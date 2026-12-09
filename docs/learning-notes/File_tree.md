Finly
│
├── Core
│   ├── Schema
│   ├── Sanitizer
│   ├── Validator
│   └── AppError
│
├── Schemas
│   └── UserSchema
│
├── Models
│   └── User
│       ├── process()
│       ├── prepare()
│       ├── hashPassword()
│       └── verifyPassword()
│
├── Database
│   ├── database.js
│   ├── UserDB
│   └── InvoiceDB
│
├── Controllers
│   ├── UserController
│   ├── DashboardController
│   └── InvoiceController
│
├── Middleware
│   ├── authentication
│   └── error handling
│
├── Routes
│   ├── auth
│   ├── dashboard
│   └── invoices
│
└── Views
    ├── auth
    ├── dashboard
    └── invoices