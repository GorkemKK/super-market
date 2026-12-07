const API_BASE_URL = '/api';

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
            const response = await fetch(`${API_BASE_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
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
            const response = await fetch(`${API_BASE_URL}/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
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
