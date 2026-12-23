const API_BASE_URL = '/api';
const IS_STATIC_DEMO =
    window.location.hostname.endsWith('github.io') ||
    window.location.protocol === 'file:' ||
    new URLSearchParams(window.location.search).get('demo') === '1';

const DEMO_STORAGE_KEYS = {
    products: 'supermarket_demo_products',
    users: 'supermarket_demo_users',
    carts: 'supermarket_demo_carts',
};

const DEMO_SEED_PRODUCTS = [
    { id: 1, name: 'Organik Süt 1L', price: 42.50, description: 'Günlük taze organik tam yağlı süt.' },
    { id: 2, name: 'Tam Buğday Ekmeği', price: 24.00, description: 'Taş fırında pişirilmiş ekşi mayalı ekmek.' },
    { id: 3, name: "Gezen Tavuk Yumurtası (15'li)", price: 115.00, description: 'Doğal yemle beslenen tavuklardan taze yumurta.' },
    { id: 4, name: 'Natürel Sızma Zeytinyağı 1L', price: 349.90, description: 'Soğuk sıkım, düşük asitli Ege zeytinyağı.' },
    { id: 5, name: 'Taze Kaşar Peyniri 500g', price: 189.50, description: 'Doğal inek sütünden üretilmiş klasik kaşar peyniri.' },
    { id: 6, name: 'Amasya Elması 1kg', price: 54.90, description: 'Mevsiminde toplanmış sulu ve çıtır Amasya elması.' },
    { id: 7, name: 'Türk Kahvesi 250g', price: 129.00, description: 'Orta kavrulmuş, ince çekilmiş taze Türk kahvesi.' },
    { id: 8, name: 'Doğal Çiçek Balı 450g', price: 219.00, description: 'Yüksek yayla çiçeklerinden katkısız süzme bal.' },
];

const DEMO_SEED_USERS = [
    { username: 'Admin', email: 'admin@supermarket.demo', password: 'admin123', role: 'ADMIN' },
    { username: 'Demo Kullanıcı', email: 'demo@supermarket.demo', password: 'demo123', role: 'USER' },
];

function readJsonStorage(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return fallback;
        const parsed = JSON.parse(raw);
        return parsed ?? fallback;
    } catch (e) {
        return fallback;
    }
}

function writeJsonStorage(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

function toBase64Url(value) {
    const bytes = new TextEncoder().encode(JSON.stringify(value));
    let binary = '';
    bytes.forEach((b) => {
        binary += String.fromCharCode(b);
    });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function createDemoJwt(user) {
    const header = toBase64Url({ alg: 'HS256', typ: 'JWT' });
    const payload = toBase64Url({ sub: user.email, scope: user.role });
    return `${header}.${payload}.demo-sig`;
}

const demoStore = {
    getProducts() {
        const products = readJsonStorage(DEMO_STORAGE_KEYS.products, null);
        if (!Array.isArray(products) || products.length === 0) {
            const seeded = DEMO_SEED_PRODUCTS.map((p) => ({ ...p }));
            writeJsonStorage(DEMO_STORAGE_KEYS.products, seeded);
            return seeded;
        }
        return products;
    },
    saveProducts(products) {
        writeJsonStorage(DEMO_STORAGE_KEYS.products, products);
    },
    getUsers() {
        const users = readJsonStorage(DEMO_STORAGE_KEYS.users, null);
        if (!Array.isArray(users) || users.length === 0) {
            const seeded = DEMO_SEED_USERS.map((u) => ({ ...u }));
            writeJsonStorage(DEMO_STORAGE_KEYS.users, seeded);
            return seeded;
        }
        return users;
    },
    saveUsers(users) {
        writeJsonStorage(DEMO_STORAGE_KEYS.users, users);
    },
    getCarts() {
        const carts = readJsonStorage(DEMO_STORAGE_KEYS.carts, {});
        return carts && typeof carts === 'object' ? carts : {};
    },
    saveCarts(carts) {
        writeJsonStorage(DEMO_STORAGE_KEYS.carts, carts);
    },
    reset() {
        localStorage.removeItem(DEMO_STORAGE_KEYS.products);
        localStorage.removeItem(DEMO_STORAGE_KEYS.users);
        localStorage.removeItem(DEMO_STORAGE_KEYS.carts);
        localStorage.removeItem('token');
    },
};

function getDemoUserFromToken() {
    const token = localStorage.getItem('token');
    if (!token) return null;
    const payload = parseJwt(token);
    if (!payload || !payload.sub) return null;
    const email = String(payload.sub).toLowerCase();
    return demoStore.getUsers().find((u) => u.email.toLowerCase() === email) || null;
}

function demoJsonResponse(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

function demoTextResponse(text, status = 200) {
    return new Response(text, {
        status,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
}

async function mockApiFetch(url, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const body = options.body ? JSON.parse(options.body) : null;

    if (url === '/products' && method === 'GET') {
        return demoJsonResponse(demoStore.getProducts(), 200);
    }

    if (url === '/products' && method === 'POST') {
        const user = getDemoUserFromToken();
        if (!user || user.role !== 'ADMIN') {
            return demoTextResponse('Bu işlem için admin yetkisi gerekli.', 403);
        }
        const products = demoStore.getProducts();
        const nextId = products.length ? Math.max(...products.map((p) => Number(p.id))) + 1 : 1;
        const newProduct = {
            id: nextId,
            name: body?.name || '',
            price: Number(body?.price || 0),
            description: body?.description || '',
        };
        products.push(newProduct);
        demoStore.saveProducts(products);
        return demoJsonResponse(newProduct, 201);
    }

    const productMatch = url.match(/^\/products\/(\d+)$/);
    if (productMatch) {
        const productId = Number(productMatch[1]);
        const user = getDemoUserFromToken();
        if (!user || user.role !== 'ADMIN') {
            return demoTextResponse('Bu işlem için admin yetkisi gerekli.', 403);
        }
        const products = demoStore.getProducts();

        if (method === 'PUT') {
            const index = products.findIndex((p) => Number(p.id) === productId);
            if (index === -1) {
                return demoTextResponse('Ürün bulunamadı.', 404);
            }
            products[index] = {
                ...products[index],
                name: body?.name ?? products[index].name,
                price: body?.price !== undefined ? Number(body.price) : products[index].price,
                description: body?.description ?? products[index].description,
            };
            demoStore.saveProducts(products);
            return demoJsonResponse(products[index], 200);
        }

        if (method === 'DELETE') {
            const filtered = products.filter((p) => Number(p.id) !== productId);
            if (filtered.length === products.length) {
                return demoTextResponse('Ürün bulunamadı.', 404);
            }
            demoStore.saveProducts(filtered);
            const carts = demoStore.getCarts();
            Object.keys(carts).forEach((emailKey) => {
                if (Array.isArray(carts[emailKey])) {
                    carts[emailKey] = carts[emailKey].filter((item) => Number(item.productId) !== productId);
                }
            });
            demoStore.saveCarts(carts);
            return demoTextResponse('Ürün silindi.', 200);
        }
    }

    if (url === '/auth/login' && method === 'POST') {
        const email = String(body?.email || '').trim().toLowerCase();
        const password = String(body?.password || '');
        const user = demoStore.getUsers().find(
            (u) => u.email.toLowerCase() === email && u.password === password
        );
        if (!user) {
            return demoTextResponse('E-posta veya şifre hatalı.', 401);
        }
        return demoJsonResponse({ accessToken: createDemoJwt(user) }, 200);
    }

    if (url === '/auth/register' && method === 'POST') {
        const username = String(body?.username || '').trim();
        const email = String(body?.email || '').trim().toLowerCase();
        const password = String(body?.password || '');
        if (!username || !email || !password) {
            return demoTextResponse('Tüm alanlar zorunludur.', 400);
        }
        const users = demoStore.getUsers();
        if (users.some((u) => u.email.toLowerCase() === email)) {
            return demoTextResponse('Bu e-posta zaten kayıtlı.', 400);
        }
        users.push({ username, email, password, role: 'USER' });
        demoStore.saveUsers(users);
        return demoTextResponse('Kayıt başarılı.', 201);
    }

    if (url === '/users/profile' && method === 'GET') {
        const user = getDemoUserFromToken();
        if (!user) {
            return demoTextResponse('Yetkisiz erişim.', 401);
        }
        return demoJsonResponse({
            username: user.username,
            email: user.email,
            role: user.role,
        }, 200);
    }

    if (url === '/cart' && method === 'GET') {
        const user = getDemoUserFromToken();
        if (!user) {
            return demoTextResponse('Yetkisiz erişim.', 401);
        }
        const carts = demoStore.getCarts();
        const entries = Array.isArray(carts[user.email.toLowerCase()])
            ? carts[user.email.toLowerCase()]
            : [];
        const products = demoStore.getProducts();
        const items = entries
            .map((entry) => {
                const product = products.find((p) => Number(p.id) === Number(entry.productId));
                if (!product) return null;
                return { product, quantity: Number(entry.quantity) };
            })
            .filter(Boolean);
        return demoJsonResponse(items, 200);
    }

    if (url === '/cart/add' && method === 'POST') {
        const user = getDemoUserFromToken();
        if (!user) {
            return demoTextResponse('Yetkisiz erişim.', 401);
        }
        const productId = Number(body?.productId);
        const addQty = Number(body?.quantity) || 1;
        const productExists = demoStore.getProducts().some((p) => Number(p.id) === productId);
        if (!productExists) {
            return demoTextResponse('Ürün bulunamadı.', 404);
        }
        const carts = demoStore.getCarts();
        const emailKey = user.email.toLowerCase();
        const items = Array.isArray(carts[emailKey]) ? carts[emailKey] : [];
        const existing = items.find((item) => Number(item.productId) === productId);
        if (existing) {
            existing.quantity = Number(existing.quantity) + addQty;
        } else {
            items.push({ productId, quantity: addQty });
        }
        carts[emailKey] = items;
        demoStore.saveCarts(carts);
        return demoTextResponse('Ürün sepete eklendi.', 200);
    }

    if (url === '/cart/update' && method === 'POST') {
        const user = getDemoUserFromToken();
        if (!user) {
            return demoTextResponse('Yetkisiz erişim.', 401);
        }
        const productId = Number(body?.productId);
        const quantity = Number(body?.quantity);
        const carts = demoStore.getCarts();
        const emailKey = user.email.toLowerCase();
        let items = Array.isArray(carts[emailKey]) ? carts[emailKey] : [];
        if (quantity <= 0) {
            items = items.filter((item) => Number(item.productId) !== productId);
        } else {
            const existing = items.find((item) => Number(item.productId) === productId);
            if (existing) {
                existing.quantity = quantity;
            } else if (demoStore.getProducts().some((p) => Number(p.id) === productId)) {
                items.push({ productId, quantity });
            }
        }
        carts[emailKey] = items;
        demoStore.saveCarts(carts);
        return demoTextResponse('Sepet güncellendi.', 200);
    }

    const cartRemoveMatch = url.match(/^\/cart\/remove\/(\d+)$/);
    if (cartRemoveMatch && method === 'DELETE') {
        const user = getDemoUserFromToken();
        if (!user) {
            return demoTextResponse('Yetkisiz erişim.', 401);
        }
        const productId = Number(cartRemoveMatch[1]);
        const carts = demoStore.getCarts();
        const emailKey = user.email.toLowerCase();
        const items = Array.isArray(carts[emailKey]) ? carts[emailKey] : [];
        carts[emailKey] = items.filter((item) => Number(item.productId) !== productId);
        demoStore.saveCarts(carts);
        return demoTextResponse('Ürün sepetten çıkarıldı.', 200);
    }

    return demoTextResponse('Endpoint bulunamadı.', 404);
}

function renderDemoBanner() {
    if (document.querySelector('.demo-banner')) return;
    const banner = document.createElement('div');
    banner.className = 'demo-banner';
    banner.innerHTML = `
        <span><i class="fa-solid fa-circle-info"></i> Canlı Demo Modu (GitHub Pages) — Veriler tarayıcınızda saklanır.</span>
        <button type="button" class="demo-reset-btn">Demoyu Sıfırla</button>
    `;
    banner.querySelector('.demo-reset-btn').addEventListener('click', () => {
        if (!confirm('Tüm demo verileri ve oturum sıfırlansın mı?')) return;
        demoStore.reset();
        window.location.reload();
    });
    document.body.prepend(banner);
}

function renderDemoLoginHints() {
    const form = document.getElementById('loginForm');
    if (!form) return;
    const container = form.closest('.form-container');
    if (!container || container.querySelector('.demo-credentials')) return;

    const box = document.createElement('div');
    box.className = 'demo-credentials';
    box.innerHTML = `
        <p><strong>Demo Hesapları</strong></p>
        <p>Kullanıcı: <code>demo@supermarket.demo</code> / <code>demo123</code></p>
        <p>Admin: <code>admin@supermarket.demo</code> / <code>admin123</code></p>
        <div class="demo-fill-buttons">
            <button type="button" class="demo-fill-btn" data-role="user">Kullanıcı Bilgilerini Doldur</button>
            <button type="button" class="demo-fill-btn" data-role="admin">Admin Bilgilerini Doldur</button>
        </div>
    `;
    box.querySelector('[data-role="user"]').addEventListener('click', () => {
        document.getElementById('email').value = 'demo@supermarket.demo';
        document.getElementById('password').value = 'demo123';
    });
    box.querySelector('[data-role="admin"]').addEventListener('click', () => {
        document.getElementById('email').value = 'admin@supermarket.demo';
        document.getElementById('password').value = 'admin123';
    });
    container.appendChild(box);
}

function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

async function fetchWithAuth(url, options = {}) {
    if (IS_STATIC_DEMO) {
        return mockApiFetch(url, options);
    }

    const token = localStorage.getItem('token');

    const headers = {
        'Content-Type': 'application/json',
        ...options.headers,
    };

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    return fetch(`${API_BASE_URL}${url}`, { ...options, headers });
}

function parseJwt(token) {
    try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(atob(base64).split('').map((c) => {
            return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));

        return JSON.parse(jsonPayload);
    } catch (e) {
        console.error('Token çözümleme hatası:', e);
        return null;
    }
}

function updateNavMenu() {
    const userActions = document.getElementById('user-actions');
    const token = localStorage.getItem('token');

    if (!userActions) return;
    userActions.innerHTML = '';

    if (token) {
        const payload = parseJwt(token);
        const userRoles = payload ? payload.scope : '';

        const profileLink = document.createElement('a');
        profileLink.href = 'profile.html';
        profileLink.innerHTML = '<i class="fa-solid fa-user"></i> Profilim';

        const cartLink = document.createElement('a');
        cartLink.href = 'cart.html';
        cartLink.innerHTML = '<i class="fa-solid fa-cart-shopping"></i> Sepetim';

        const logoutLink = document.createElement('a');
        logoutLink.href = '#';
        logoutLink.innerHTML = '<i class="fa-solid fa-right-from-bracket"></i> Çıkış Yap';
        logoutLink.addEventListener('click', (e) => {
            e.preventDefault();
            localStorage.removeItem('token');
            alert('Başarıyla çıkış yapıldı.');
            window.location.href = 'index.html';
        });

        userActions.appendChild(profileLink);
        userActions.appendChild(cartLink);

        if (userRoles && userRoles.includes('ADMIN')) {
            const adminLink = document.createElement('a');
            adminLink.href = 'admin.html';
            adminLink.innerHTML = '<i class="fa-solid fa-gear"></i> Admin Paneli';
            userActions.appendChild(adminLink);
        }

        userActions.appendChild(logoutLink);
    } else {
        const loginLink = document.createElement('a');
        loginLink.href = 'login.html';
        loginLink.innerHTML = '<i class="fa-solid fa-right-to-bracket"></i> Giriş Yap';

        const registerLink = document.createElement('a');
        registerLink.href = 'register.html';
        registerLink.innerHTML = '<i class="fa-solid fa-user-plus"></i> Kayıt Ol';

        userActions.appendChild(loginLink);
        userActions.appendChild(registerLink);
    }
}

function createProductCardMarkup(product) {
    return `
        <h3>${escapeHtml(product.name)}</h3>
        <p>${escapeHtml(product.description)}</p>
        <p class="product-price">${Number(product.price).toFixed(2)} TL</p>
        <button class="add-to-cart btn" data-product-id="${product.id}">Sepete Ekle</button>
    `;
}

async function fetchAndRenderProducts() {
    const productListContainer = document.getElementById('product-list-container');
    if (!productListContainer) return;

    try {
        const response = await fetchWithAuth('/products');
        if (!response.ok) throw new Error('Ürünler yüklenemedi.');

        const products = await response.json();
        productListContainer.innerHTML = '';
        products.forEach(product => {
            const productCard = document.createElement('div');
            productCard.className = 'product-card';
            productCard.innerHTML = createProductCardMarkup(product);
            productListContainer.appendChild(productCard);
        });

        productListContainer.querySelectorAll('.add-to-cart').forEach(button => {
            button.addEventListener('click', handleAddToCart);
        });
    } catch (error) {
        console.error('Ürünler yüklenemedi:', error);
        productListContainer.innerHTML = '<p>Ürünler yüklenirken bir hata oluştu.</p>';
    }
}

async function fetchAndRenderProductSlider() {
    const productSliderContainer = document.getElementById('featured-product-list');
    if (!productSliderContainer) return;

    try {
        const response = await fetchWithAuth('/products');
        if (!response.ok) throw new Error('Ürünler yüklenemedi.');

        const products = await response.json();
        productSliderContainer.innerHTML = '';

        products.forEach(product => {
            const slide = document.createElement('div');
            slide.className = 'swiper-slide';
            slide.innerHTML = `<div class="product-card">${createProductCardMarkup(product)}</div>`;
            productSliderContainer.appendChild(slide);
        });

        productSliderContainer.querySelectorAll('.add-to-cart').forEach(button => {
            button.addEventListener('click', handleAddToCart);
        });

        new Swiper('.product-slider', {
            slidesPerView: 1,
            spaceBetween: 30,
            loop: products.length > 1,
            pagination: {
                el: '.swiper-pagination',
                clickable: true,
            },
            navigation: {
                nextEl: '.swiper-button-next',
                prevEl: '.swiper-button-prev',
            },
            breakpoints: {
                640: { slidesPerView: 2, spaceBetween: 20 },
                768: { slidesPerView: 3, spaceBetween: 30 },
                1024: { slidesPerView: 4, spaceBetween: 30 },
            },
        });
    } catch (error) {
        console.error('Slider ürünleri yüklenemedi:', error);
    }
}

async function handleAddToCart(event) {
    if (!localStorage.getItem('token')) {
        alert('Lütfen önce giriş yapın.');
        window.location.href = 'login.html';
        return;
    }

    const productId = event.target.dataset.productId;
    try {
        const response = await fetchWithAuth('/cart/add', {
            method: 'POST',
            body: JSON.stringify({ productId, quantity: 1 }),
        });

        if (response.ok) {
            alert('Ürün sepete eklendi!');
        } else {
            const error = await response.text();
            alert(`Ürün eklenemedi: ${error}`);
        }
    } catch (error) {
        console.error('Sepete ekleme hatası:', error);
        alert('Sepete ekleme sırasında bir hata oluştu.');
    }
}

async function renderCart() {
    const cartItemsContainer = document.getElementById('cart-items');
    const cartTotalPriceEl = document.getElementById('cart-total-price');
    if (!cartItemsContainer) return;

    try {
        const response = await fetchWithAuth('/cart');
        if (!response.ok) throw new Error('Sepet bilgileri alınamadı.');

        const cartItems = await response.json();
        cartItemsContainer.innerHTML = '';
        let total = 0;

        if (cartItems.length === 0) {
            cartItemsContainer.innerHTML = '<p>Sepetinizde ürün bulunmamaktadır.</p>';
        } else {
            cartItems.forEach(item => {
                const itemPrice = Number(item.product.price);
                const itemTotal = itemPrice * item.quantity;
                total += itemTotal;

                const itemElement = document.createElement('div');
                itemElement.className = 'cart-item';
                itemElement.innerHTML = `
                    <div class="cart-item-info">
                        <h4>${escapeHtml(item.product.name)}</h4>
                        <p>${itemPrice.toFixed(2)} TL</p>
                    </div>
                    <div class="cart-item-controls">
                        <button class="quantity-btn decrease-btn" data-product-id="${item.product.id}" data-quantity="${item.quantity}">-</button>
                        <span class="quantity-value">${item.quantity}</span>
                        <button class="quantity-btn increase-btn" data-product-id="${item.product.id}" data-quantity="${item.quantity}">+</button>
                    </div>
                    <div class="cart-item-price">
                        <span>${itemTotal.toFixed(2)} TL</span>
                    </div>
                    <button class="remove-item-btn" data-product-id="${item.product.id}">&times;</button>
                `;
                cartItemsContainer.appendChild(itemElement);
            });
        }

        cartTotalPriceEl.textContent = `${total.toFixed(2)} TL`;

        cartItemsContainer.querySelectorAll('.increase-btn, .decrease-btn').forEach(button => {
            button.addEventListener('click', handleQuantityUpdate);
        });
        cartItemsContainer.querySelectorAll('.remove-item-btn').forEach(button => {
            button.addEventListener('click', handleItemRemove);
        });
    } catch (error) {
        console.error('Sepet yüklenemedi:', error);
        cartItemsContainer.innerHTML = '<p>Sepet bilgileri yüklenirken bir hata oluştu. Lütfen giriş yaptığınızdan emin olun.</p>';
    }
}

async function handleQuantityUpdate(event) {
    const button = event.target;
    const productId = button.dataset.productId;
    const currentQuantity = parseInt(button.dataset.quantity, 10);

    const newQuantity = button.classList.contains('increase-btn')
        ? currentQuantity + 1
        : currentQuantity - 1;

    try {
        const response = await fetchWithAuth('/cart/update', {
            method: 'POST',
            body: JSON.stringify({ productId, quantity: newQuantity }),
        });
        if (response.ok) {
            renderCart();
        } else {
            alert('Adet güncellenirken bir hata oluştu.');
        }
    } catch (error) {
        console.error('Adet güncelleme hatası:', error);
    }
}

async function handleItemRemove(event) {
    const productId = event.target.dataset.productId;

    if (!confirm('Bu ürünü sepetten kaldırmak istediğinize emin misiniz?')) return;

    try {
        const response = await fetchWithAuth(`/cart/remove/${productId}`, {
            method: 'DELETE',
        });
        if (response.ok) {
            renderCart();
        } else {
            alert('Ürün silinirken bir hata oluştu.');
        }
    } catch (error) {
        console.error('Ürün silme hatası:', error);
    }
}

async function fetchAndRenderProfile() {
    const profileUsername = document.getElementById('profile-username');
    const profileEmail = document.getElementById('profile-email');

    if (!profileUsername || !profileEmail || !localStorage.getItem('token')) {
        return;
    }

    try {
        const response = await fetchWithAuth('/users/profile');
        if (response.ok) {
            const user = await response.json();
            profileUsername.textContent = user.username;
            profileEmail.textContent = user.email;
        } else {
            console.error('Profil bilgileri alınamadı.');
            profileUsername.textContent = 'Bilgi alınamadı';
            profileEmail.textContent = 'Bilgi alınamadı';
        }
    } catch (error) {
        console.error('Profil bilgileri alınırken hata:', error);
    }
}

const adminFunctions = {
    modal: document.getElementById('product-modal'),
    modalTitle: document.getElementById('modal-title'),
    modalActionBtn: document.getElementById('modal-action-btn'),
    productForm: document.getElementById('product-form'),
    hiddenProductId: document.getElementById('product-id'),

    init() {
        if (!this.modal) return;
        document.getElementById('show-add-modal-btn').addEventListener('click', () => this.openModal('add'));
        this.modal.querySelector('.close-btn').addEventListener('click', () => this.closeModal());
        this.productForm.addEventListener('submit', (e) => this.handleFormSubmit(e));
        this.fetchProducts();
    },

    openModal(mode, product = null) {
        this.productForm.reset();
        if (mode === 'add') {
            this.modalTitle.textContent = 'Yeni Ürün Ekle';
            this.modalActionBtn.textContent = 'Ekle';
            this.hiddenProductId.value = '';
        } else if (mode === 'edit' && product) {
            this.modalTitle.textContent = 'Ürünü Düzenle';
            this.modalActionBtn.textContent = 'Güncelle';
            this.hiddenProductId.value = product.id;
            document.getElementById('product-name').value = product.name;
            document.getElementById('product-price').value = product.price;
            document.getElementById('product-description').value = product.description;
        }
        this.modal.classList.add('show');
    },

    closeModal() {
        this.modal.classList.remove('show');
    },

    async handleFormSubmit(event) {
        event.preventDefault();
        const productId = this.hiddenProductId.value;
        const productData = {
            name: document.getElementById('product-name').value,
            price: parseFloat(document.getElementById('product-price').value),
            description: document.getElementById('product-description').value,
        };
        if (productId) {
            await this.handleUpdate(productId, productData);
        } else {
            await this.handleAdd(productData);
        }
    },

    async fetchProducts() {
        try {
            const response = await fetchWithAuth('/products');
            if (!response.ok) throw new Error('Ürünler alınamadı.');
            const products = await response.json();
            this.renderProducts(products);
        } catch (error) {
            console.error('Admin ürünleri yüklenemedi:', error);
        }
    },

    renderProducts(products) {
        const productListBody = document.getElementById('product-list-body');
        if (!productListBody) return;
        productListBody.innerHTML = '';
        products.forEach(product => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${product.id}</td>
                <td>${escapeHtml(product.name)}</td>
                <td>${Number(product.price).toFixed(2)} TL</td>
                <td>${escapeHtml(product.description)}</td>
                <td>
                    <button class="btn btn-edit">Düzenle</button>
                    <button class="btn btn-delete">Sil</button>
                </td>
            `;
            row.querySelector('.btn-edit').addEventListener('click', () => this.openModal('edit', product));
            row.querySelector('.btn-delete').addEventListener('click', () => this.handleDelete(product.id));
            productListBody.appendChild(row);
        });
    },

    async handleAdd(product) {
        try {
            const response = await fetchWithAuth('/products', {
                method: 'POST',
                body: JSON.stringify(product),
            });
            if (!response.ok) throw new Error('Ürün eklenemedi.');
            alert('Ürün başarıyla eklendi!');
            this.closeModal();
            await this.fetchProducts();
        } catch (error) {
            alert(error.message);
        }
    },

    async handleUpdate(productId, product) {
        try {
            const response = await fetchWithAuth(`/products/${productId}`, {
                method: 'PUT',
                body: JSON.stringify(product),
            });
            if (!response.ok) throw new Error('Ürün güncellenemedi.');
            alert('Ürün başarıyla güncellendi!');
            this.closeModal();
            await this.fetchProducts();
        } catch (error) {
            alert(error.message);
        }
    },

    async handleDelete(productId) {
        if (!confirm(`ID'si ${productId} olan ürünü silmek istediğinizden emin misiniz?`)) return;
        try {
            const response = await fetchWithAuth(`/products/${productId}`, { method: 'DELETE' });
            if (response.ok) {
                alert('Ürün başarıyla silindi!');
                await this.fetchProducts();
            } else {
                throw new Error('Ürün silinemedi.');
            }
        } catch (error) {
            alert(error.message);
        }
    },
};

const loginForm = document.getElementById('loginForm');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        try {
            const response = await fetchWithAuth('/auth/login', {
                method: 'POST',
                body: JSON.stringify({ email, password }),
            });
            if (response.ok) {
                const data = await response.json();
                localStorage.setItem('token', data.accessToken);
                alert('Giriş başarılı!');
                window.location.href = 'index.html';
            } else {
                alert('Giriş başarısız: E-posta veya şifre hatalı.');
            }
        } catch (error) {
            console.error('Giriş hatası:', error);
            alert('Giriş sırasında bir hata oluştu.');
        }
    });
}

const registrationForm = document.getElementById('registrationForm');
if (registrationForm) {
    registrationForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('username').value;
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        const confirmPassword = document.getElementById('confirmPassword').value;
        if (password !== confirmPassword) {
            alert('Şifreler uyuşmuyor!');
            return;
        }
        try {
            const response = await fetchWithAuth('/auth/register', {
                method: 'POST',
                body: JSON.stringify({ username, email, password }),
            });
            if (response.ok) {
                alert('Kayıt başarılı! Lütfen giriş yapın.');
                window.location.href = 'login.html';
            } else {
                const errorText = await response.text();
                alert(`Kayıt başarısız: ${errorText}`);
            }
        } catch (error) {
            console.error('Kayıt hatası:', error);
            alert('Kayıt sırasında bir hata oluştu.');
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    if (IS_STATIC_DEMO) {
        renderDemoBanner();
        renderDemoLoginHints();
    }

    updateNavMenu();

    if (document.getElementById('product-list-container')) {
        fetchAndRenderProducts();
    }
    if (document.querySelector('.product-slider')) {
        fetchAndRenderProductSlider();
    }
    if (document.getElementById('cart-items')) {
        renderCart();
        const checkoutBtn = document.querySelector('.checkout-btn');
        if (checkoutBtn) {
            checkoutBtn.addEventListener('click', () => {
                alert('Sipariş/ödeme modülü demo sürümünde aktif değildir.');
            });
        }
    }
    if (document.getElementById('profile-username')) {
        fetchAndRenderProfile();
    }
    if (document.querySelector('.admin-products-container')) {
        adminFunctions.init();
    }
});
