# Super Market

<p align="center">
  <img alt="Java 17" src="https://img.shields.io/badge/Java-17-ED8B00?logo=openjdk&logoColor=white">
  <img alt="Spring Boot 3.2" src="https://img.shields.io/badge/Spring%20Boot-3.2-6DB33F?logo=springboot&logoColor=white">
  <img alt="Spring Security JWT" src="https://img.shields.io/badge/Security-JWT-111111?logo=springsecurity&logoColor=6DB33F">
  <img alt="Spring Data JPA" src="https://img.shields.io/badge/Data-JPA-6DB33F">
  <img alt="H2 / MySQL" src="https://img.shields.io/badge/DB-H2%20%2F%20MySQL-4479A1?logo=mysql&logoColor=white">
  <br>
  <a href="https://gorkemkk.github.io/super-market/"><img alt="Live Demo" src="https://img.shields.io/badge/Live-Demo-2EA44F"></a>
  <a href="LICENSE"><img alt="License MIT" src="https://img.shields.io/badge/License-MIT-brightgreen"></a>
</p>

Super Market is a full-stack e-commerce web application built with Spring Boot, Spring Security, Spring Data JPA, and a vanilla HTML, CSS, and JavaScript frontend.

### Live demo

You can try the app online at [gorkemkk.github.io/super-market](https://gorkemkk.github.io/super-market/). Because GitHub Pages only serves static files, the online demo runs in browser-only mode using `localStorage` with a set of sample products preloaded. Changes stay in your browser and can be reset anytime from the top banner.

Two demo accounts are available on the login page: `demo@supermarket.demo` with password `demo123` for a regular user, and `admin@supermarket.demo` with password `admin123` for managing products in the admin panel.

### How it works

The backend lives under `src/main/java/com/projem/super_market/` and runs on Java 17 and Spring Boot 3.2.5. It separates configuration, REST controllers, DTOs, JPA models (`User`, `Product`, `Cart`, `CartItem`), repositories, and services. Authentication is stateless with JWT tokens signed through JJWT `0.11.5`, passwords are hashed with `BCrypt`, and access is split between `USER` and `ADMIN` roles.

The frontend lives under `src/main/resources/static/` as plain HTML, CSS, and JavaScript using Swiper.js for the featured products slider and Font Awesome for icons. When served by Spring Boot it talks to `/api` directly; when opened on GitHub Pages it switches to the in-browser mock API so every page remains usable without a backend server.

Data is stored in a file-based H2 database at `./data/supermarket_db` by default, so you can run the project locally without installing a separate database. To use MySQL instead, activate the `mysql` profile configured in [application-mysql.properties](src/main/resources/application-mysql.properties), which defaults to `jdbc:mysql://localhost:3306/supermarket_db`.

### Running locally

You need Java 17 or newer and Maven 3.9+. Configuration values are read from environment variables rather than committed to properties files; see [.env.example](.env.example) for the full list.

`JWT_SECRET` is required before startup and must be a Base64-encoded 256-bit (at least 32-byte) key for HMAC-SHA256 signing. Optional variables include `APP_ADMIN_EMAIL` and `APP_ADMIN_PASSWORD` to seed an initial admin account on first startup, `H2_CONSOLE_ENABLED=true` to turn on `/h2-console` during local development, and `DB_URL`, `DB_DRIVER`, `DB_USERNAME`, and `DB_PASSWORD` to override the datasource.

On PowerShell, generate a secret and start the app with:

```powershell
$bytes = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$env:JWT_SECRET = [Convert]::ToBase64String($bytes)
$env:APP_ADMIN_EMAIL = "admin@supermarket.local"
$env:APP_ADMIN_PASSWORD = "ChangeMe123!"
mvn spring-boot:run
```

On Bash (macOS or Linux):

```bash
export JWT_SECRET=$(openssl rand -base64 32)
export APP_ADMIN_EMAIL="admin@supermarket.local"
export APP_ADMIN_PASSWORD="ChangeMe123!"
mvn spring-boot:run
```

To run against MySQL instead of H2 on PowerShell:

```powershell
$env:SPRING_PROFILES_ACTIVE = "mysql"
$env:DB_USERNAME = "root"
$env:DB_PASSWORD = "your-mysql-password"
$env:JWT_SECRET = "<base64-256-bit-secret>"
mvn spring-boot:run
```

Once the server is up, open `http://localhost:8080`. To run the test suite against the isolated in-memory H2 database configured in `src/test/resources/application.properties`, run `mvn test`.

### API

Public endpoints handle registration (`POST /api/auth/register`), login (`POST /api/auth/login`), and reading the product catalog (`GET /api/products`). Authenticated users can read their profile (`GET /api/users/profile`) and manage their shopping cart with `GET /api/cart`, `POST /api/cart/add`, `POST /api/cart/update` (sending a quantity of `0` or less removes the item), and `DELETE /api/cart/remove/{productId}`.

Product management requires an `ADMIN` role and exposes `POST /api/products` to create a product, `PUT /api/products/{id}` to update one, and `DELETE /api/products/{id}` to remove one.

### License

Released under the [MIT License](LICENSE).
