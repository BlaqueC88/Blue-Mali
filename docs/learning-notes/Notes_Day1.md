Finly Apprenticeship - Day 1 Notes
Philosophy

I'm not learning Express.

I'm learning how web applications work.

Express is only the set of tools.

A mechanic doesn't learn "spanners."

He learns how a truck works.

----------------
The Request Journey

Browser
   │
   ▼
Express App
   │
   ▼
Middleware
   │
   ▼
Router
   │
   ▼
Controller
   │
   ▼
Model
   │
   ▼
Database
   │
   ▼
Controller
   │
   ▼
Response
   │
   ▼
Browser

Every request follows this path.

---------------------------
What express() returns

const app = express();

express() creates one Express application object.

app is simply a variable pointing to that object.

It could just as easily be:

const myWebsite = express();

The variable name is not important.

The object returned by express() is.

–-----------------------------
Primitive vs Reference Values

Primitive values:

String
Number
Boolean
Null
Undefined
BigInt
Symbol

These are copied.

Example:

let x = 10;
let y = x;

y = 20;

console.log(x); // 10

Objects are references.

const user = {
    name: "Jack"
};

const anotherUser = user;

anotherUser.name = "Blaque";

console.log(user.name);
// Blaque

Both variables point to the same object.

--------------------------
Making a Copy

const copy = {
    ...user
};

This creates a new object.

Changing copy does not change user.

This is called a shallow copy.

----------------------------
Middleware

Middleware are processing stations.

Every incoming request moves through them one by one.

Example:

Browser
    │
    ▼
Morgan
    │
    ▼
express.urlencoded()
    │
    ▼
Router
    │
    ▼
Controller

Each middleware has ONE responsibility.

---------------------------
app.use()

app.use(morgan("dev"));

app.use(express.urlencoded({ extended: false }));

app.use("/", userRouter);

app.use() does NOT execute code immediately.

It registers middleware into Express' request pipeline.

When a request arrives, Express runs them in order.

Top to bottom.

-------------------------------
Why Order Matters

app.use(morgan("dev"));

app.use("/", userRouter);

Morgan logs every request.

If we reverse them:

app.use("/", userRouter);

app.use(morgan("dev"));

The router may send the response first.

Morgan never gets called.

--------------------------
next()

A middleware has two choices.

Continue:

next();

or finish the request:

res.send(...)

res.render(...)

res.redirect(...)

Once the response is sent,

the pipeline stops.

------------------------
Request Object

Express builds the request object while the request moves through middleware.

Different middleware add different properties.

------------------------
req.body

Created by

express.urlencoded()

Contains data submitted from forms.

Example:

req.body = {
    name: "Blaque",
    email: "blaque@email.com",
    password: "secret123"
}

Controllers read from here.

-----------------------------
req.params

Created by Express routing.

Route:

/dashboard/invoices/:id

URL:

/dashboard/invoices/42

Produces

req.params = {
    id: "42"
}

The controller can then do:

const id = req.params.id;

-----------------------------
req.query

URL:

/dashboard?page=2

Produces

req.query.page

Query strings are different from route parameters.

----------------------------
GET vs POST

GET

"I want information."

GET /login

Usually displays a page.

-------
POST

"Here is some information."

POST /login

Usually sends form data.

-------

Mechanic analogy:

GET

Customer asks receptionist for a repair form.

POST

Customer returns with the completed form.

----------------------------
Routers

app.use("/dashboard", dashboardRouter);

Everything beginning with

/dashboard

is sent to

dashboardRouter

Inside the router we write

router.get("/customers");

NOT

router.get("/dashboard/customers");

because the router already knows it lives under /dashboard.

-----------------------------
Controllers

Controllers coordinate work.

They should NOT contain business rules.

They should NOT know database implementation details.

Controller responsibilities:

Receive request.
Read request data.
Call model.
Call database.
Send response.

------------------------
Models

Models represent business rules.

Example:

User.create(data)

The model is responsible for creating a valid User.

It uses:

Sanitizer

Validator

Schema

before returning clean data.

-----------------------------

Database Classes

Example:

UserDB

Only responsible for CRUD.

create()

find()

update()

delete()

Nothing else.

No validation.

No formatting.

No routing.

-------------------------
Separation of Concerns

Each file should have one responsibility.

Example:

Sanitizer

↓

Only sanitizes.

Validator

↓

Only validates.

Controller

↓

Coordinates.

Database

↓

Stores and retrieves data.

Keeping responsibilities separate makes debugging easier and prevents breaking unrelated parts of the application.

---------------------
Mental Model

Express Application

↓

Workshop

Router

↓

Receptionist / Dispatch Office

Middleware

↓

Inspection Stations

Controller

↓

Mechanic

Model

↓

Workshop Procedures

Database

↓

Parts Warehouse / Records Office

Response

↓

Truck Returned to Customer

-----------------------------
Senior Developer Notes

Don't ask:

"What code do I write?"

Ask:

"What responsibility does this file have?"

When every file has one clear responsibility, the code almost writes itself.

------------------------------
Things I Learned Today

✓ Primitive vs reference values.

✓ Why spread creates a shallow copy.

✓ What middleware really is.

✓ Why middleware order matters.

✓ What app.use() actually does.

✓ How req.body is created.

✓ How req.params is created.

✓ Difference between GET and POST.

✓ Why routers don't repeat path prefixes.

✓ Controllers coordinate work.

✓ Models enforce business rules.

✓ Database classes only perform CRUD.

✓ Separation of concerns.

-----------------------------------
Quote:

"Don't think about the code first. Think about the journey the request takes through the application. Once you understand the journey, every file has an obvious job." - Senior Dev: ChatGPT

I'd suggest a simple nightly routine (10–15 minutes)
1. Read the day's notes (5 minutes)

Don't rush. Read slowly.

When you see:

Middleware

don't immediately move on.

Pause and ask yourself:

"Why does middleware exist?"

If you can answer without looking, you've understood it.

2. Close the notes (3 minutes)

Now try to explain today's lesson out loud.

Pretend you're teaching a new apprentice.

For example:

"Express builds a pipeline. Every request travels through middleware before reaching the controller..."

If you get stuck, you've found what needs another look tomorrow.

3. Ask one question (2 minutes)

Write one question in your notebook.

Examples:

Why doesn't res.render() call next()?
Why is a router considered middleware?
Why does req.body need middleware but req.params doesn't?

Those questions become tomorrow's warm-up.