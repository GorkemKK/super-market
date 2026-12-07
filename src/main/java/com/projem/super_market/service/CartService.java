package com.projem.super_market.service;

import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.projem.super_market.dto.CartItemDTO;
import com.projem.super_market.dto.ProductDTO;
import com.projem.super_market.model.Cart;
import com.projem.super_market.model.CartItem;
import com.projem.super_market.model.Product;
import com.projem.super_market.model.User;
import com.projem.super_market.repository.CartItemRepository;
import com.projem.super_market.repository.CartRepository;
import com.projem.super_market.repository.ProductRepository;
import com.projem.super_market.repository.UserRepository;

@Service
public class CartService {

    private final CartRepository cartRepository;
    private final CartItemRepository cartItemRepository;
    private final UserRepository userRepository;
    private final ProductRepository productRepository;

    public CartService(CartRepository cartRepository,
                       CartItemRepository cartItemRepository,
                       UserRepository userRepository,
                       ProductRepository productRepository) {
        this.cartRepository = cartRepository;
        this.cartItemRepository = cartItemRepository;
        this.userRepository = userRepository;
        this.productRepository = productRepository;
    }

    @Transactional
    public Cart getCart(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new NoSuchElementException("Kullanıcı bulunamadı"));
        return cartRepository.findByUser(user)
                .orElseGet(() -> {
                    Cart newCart = new Cart();
                    newCart.setUser(user);
                    return cartRepository.save(newCart);
                });
    }

    @Transactional
    public CartItemDTO addProductToCart(Long userId, Long productId, int quantity) {
        if (quantity <= 0) {
            throw new IllegalArgumentException("Ürün adedi pozitif olmalıdır.");
        }
        Cart cart = getCart(userId);
        Product product = findProduct(productId);
        Optional<CartItem> existingCartItem = cartItemRepository.findByCartAndProduct(cart, product);

        CartItem savedItem;
        if (existingCartItem.isPresent()) {
            CartItem cartItem = existingCartItem.get();
            cartItem.setQuantity(cartItem.getQuantity() + quantity);
            savedItem = cartItemRepository.save(cartItem);
        } else {
            CartItem newCartItem = new CartItem();
            newCartItem.setCart(cart);
            newCartItem.setProduct(product);
            newCartItem.setQuantity(quantity);
            savedItem = cartItemRepository.save(newCartItem);
        }
        return toDto(savedItem);
    }

    public List<CartItemDTO> getCartItems(Long userId) {
        Cart cart = getCart(userId);
        return cartItemRepository.findByCart(cart).stream()
                .map(this::toDto)
                .collect(Collectors.toList());
    }

    @Transactional
    public CartItemDTO updateItemQuantity(Long userId, Long productId, int quantity) {
        if (quantity <= 0) {
            removeItemFromCart(userId, productId);
            return null;
        }
        Cart cart = getCart(userId);
        Product product = findProduct(productId);
        CartItem cartItem = cartItemRepository.findByCartAndProduct(cart, product)
                .orElseThrow(() -> new NoSuchElementException("Sepet öğesi bulunamadı"));

        cartItem.setQuantity(quantity);
        return toDto(cartItemRepository.save(cartItem));
    }

    @Transactional
    public void removeItemFromCart(Long userId, Long productId) {
        Cart cart = getCart(userId);
        Product product = findProduct(productId);
        CartItem cartItem = cartItemRepository.findByCartAndProduct(cart, product)
                .orElseThrow(() -> new NoSuchElementException("Sepet öğesi bulunamadı"));

        cartItemRepository.delete(cartItem);
    }

    private Product findProduct(Long productId) {
        return productRepository.findById(productId)
                .orElseThrow(() -> new NoSuchElementException("Ürün bulunamadı"));
    }

    private CartItemDTO toDto(CartItem item) {
        return new CartItemDTO(
                item.getQuantity(),
                new ProductDTO(
                        item.getProduct().getId(),
                        item.getProduct().getName(),
                        item.getProduct().getPrice()
                )
        );
    }
}
