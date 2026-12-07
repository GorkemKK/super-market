# Super Market

Full-stack e-commerce web application built with **Spring Boot**, **Spring Security (JWT)**, **Spring Data JPA**, and a **Vanilla HTML/CSS/JavaScript** frontend.

## Features

- **Authentication & Authorization**: Stateless JWT authentication (`BCrypt` password hashing, role-based access control with `USER` and `ADMIN` roles).
- **Product Catalog**: Public product listing, featured product carousel, and admin-only product creation, editing, and deletion.
- **Shopping Cart**: Per-user persistent shopping cart with add, quantity update, and item removal operations.
- **User Profile**: Authenticated profile endpoint returning user details without exposing sensitive fields.

## Tech Stack

- **Backend**: Java 17+, Spring Boot 3.2.5, Spring Web, Spring Security, Spring Data JPA, JJWT (`0.11.5`), MySQL (`mysql-connector-j`), H2 Database
- **Frontend**: HTML5, CSS3, Vanilla JavaScript, Swiper.js, Font Awesome
- **Build & Test**: Maven, JUnit 5, Spring MockMvc

## Project Structure

```text
super-market/
├── src/
│   ├── main/
│   │   ├── java/com/projem/super_market/
│   │   │   ├── config/        # Security, JWT filter, startup admin seeding
│   │   │   ├── controller/    # REST controllers & global exception handler
│   │   │   ├── dto/           # Request/response DTOs
│   │   │   ├── model/         # JPA entities (User, Product, Cart, CartItem)
│   │   │   ├── repository/    # Spring Data JPA repositories
│   │   │   └── service/       # Business logic & JWT token service
│   │   └── resources/
│   │       ├── static/        # Frontend pages, styles, and client scripts
│   │       ├── application.properties
│   │       └── application-mysql.properties
│   └── test/
│       ├── java/com/projem/super_market/
│       └── resources/application.properties
├── .env.example
├── pom.xml
└── README.md
```

## Getting Started

### Prerequisites

- Java 17 or higher
- Maven 3.9+

### Configuration

By default, the application uses an embedded file-based H2 database (`./data/supermarket_db`). To run with MySQL instead, activate the `mysql` Spring profile (`src/main/resources/application-mysql.properties`), which configures `com.mysql.cj.jdbc.Driver` and connects to `jdbc:mysql://localhost:3306/supermarket_db` (overridable via `DB_URL`) using `DB_USERNAME` and `DB_PASSWORD`.

Sensitive values are read from environment variables rather than stored in `application.properties`. See [.env.example](.env.example) for all available options.

Required before starting the application:

- `JWT_SECRET`: Base64-encoded 256-bit (at least 32-byte) secret key for HMAC-SHA256 signing.

Optional:

- `DB_URL`, `DB_DRIVER`, `DB_USERNAME`, `DB_PASSWORD`: Override the default local H2 datasource (`./data/supermarket_db`) to connect to MySQL or another JDBC database.
- `SPRING_PROFILES_ACTIVE=mysql`: Activate the MySQL profile ([application-mysql.properties](src/main/resources/application-mysql.properties)), which defaults to `jdbc:mysql://localhost:3306/supermarket_db` and reads credentials from `DB_USERNAME` and `DB_PASSWORD`.
- `APP_ADMIN_EMAIL`, `APP_ADMIN_PASSWORD`: Seed an initial `ADMIN` user on startup if one does not exist.
- `H2_CONSOLE_ENABLED`: Set to `true` in local development to enable `/h2-console` (disabled by default).

### Run with MySQL (PowerShell)

```powershell
$env:SPRING_PROFILES_ACTIVE = "mysql"
$env:DB_USERNAME = "root"
$env:DB_PASSWORD = "your-mysql-password"
$env:JWT_SECRET = "<base64-256-bit-secret>"

mvn spring-boot:run
```

### Run Locally (PowerShell)

```powershell
$bytes = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$env:JWT_SECRET = [Convert]::ToBase64String($bytes)

# Optional: seed an admin account on first startup
$env:APP_ADMIN_EMAIL = "admin@supermarket.local"
$env:APP_ADMIN_PASSWORD = "ChangeMe123!"

mvn spring-boot:run
```

### Run Locally (Bash / macOS / Linux)

```bash
export JWT_SECRET=$(openssl rand -base64 32)

# Optional: seed an admin account on first startup
export APP_ADMIN_EMAIL="admin@supermarket.local"
export APP_ADMIN_PASSWORD="ChangeMe123!"

mvn spring-boot:run
```

Once running, open `http://localhost:8080`.

### Run Tests

Tests use an isolated in-memory H2 database configured in `src/test/resources/application.properties`.

```bash
mvn test
```

## API Endpoints

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a new `USER` account |
| `POST` | `/api/auth/login` | Public | Authenticate and receive a JWT |
| `GET` | `/api/products` | Public | List all products |
| `POST` | `/api/products` | `ADMIN` | Create a new product |
| `PUT` | `/api/products/{id}` | `ADMIN` | Update an existing product |
| `DELETE` | `/api/products/{id}` | `ADMIN` | Delete a product |
| `GET` | `/api/cart` | Authenticated | List current user's cart items |
| `POST` | `/api/cart/add` | Authenticated | Add a product to the cart |
| `POST` | `/api/cart/update` | Authenticated | Update item quantity (`<= 0` removes item) |
| `DELETE` | `/api/cart/remove/{productId}` | Authenticated | Remove a product from the cart |
| `GET` | `/api/users/profile` | Authenticated | Get current user's profile |

## Known Limitations

- `spring.jpa.hibernate.ddl-auto=update` is used for local convenience; in production environments it should be replaced with versioned schema migrations (such as Flyway or Liquibase).
- JWT authentication is purely stateless without server-side token revocation or a blacklist; issued tokens remain valid until their configured expiration (`jwt.expiration-ms`).

## License

This project is licensed under the [MIT License](LICENSE).
