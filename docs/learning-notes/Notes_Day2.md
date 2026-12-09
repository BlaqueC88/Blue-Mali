Finly Apprenticeship – Day 2 Notes (4 August)

1. Express is a function... and an object

Functions in JavaScript are objects.

This means they can have properties.

function express() {}

express.Router = function () {};
express.json = function () {};
express.urlencoded = function () {};

So:

express()

creates an Application object.

While:

express.Router()

creates a Router object.

The same Express module exposes different factory functions.

-------------
2. Functions are first-class objects

Functions can be stored in variables.

const handler = UserController.signup;

handler();

Both variables point to the same function object.

Exactly like:

const anotherApp = app;

No copy is created.

Only another reference.

---------------
3. Why we pass a function instead of calling it

Correct:

router.post("/signup", UserController.signup);

Wrong:

router.post("/signup", UserController.signup());

The router stores a reference to the function.

Express calls it later when a request arrives.

--------------
4. Controllers coordinate

Controllers do not sanitize.

Controllers do not validate.

Controllers do not store data.

Controllers coordinate the movement of data.

Typical flow:

Request
↓

Controller
↓

Model

↓

Database

↓

Response

-----------------
5. res.render()
res.render("auth/signup", {
    title: "Create Account"
});

Express:

Finds the EJS file.
Combines it with the data object.
Produces HTML.
Sends HTML to the browser.

The browser never receives EJS.

Only HTML.

---------------
6. How Express finds views

Earlier we configured:

app.set("views", "./views");

Therefore:

res.render("auth/signup");

looks for:

views/auth/signup.ejs

If we wrote:

res.render("signup");

Express would look for:

views/signup.ejs

Computers never guess.

They follow instructions exactly.

-----------------
7. Every request gets ONE response

Valid examples:

res.render(...);

res.redirect(...);

res.send(...);

res.json(...);

Only one of these should happen.

After a response is sent, the HTTP conversation is finished.

Trying to send another response causes:

Cannot set headers after they are sent

--------------------
8. GET vs POST

GET

Browser

↓

Give me a page

POST

Browser

↓

Here is completed data

-------------------
9. The browser creates the request

Given:

<form action="/signup" method="POST">

and

<input name="email">

the browser creates something conceptually like:

{
    email: "blaque@email.com"
}

Express does not build the request.

It only receives it.

--------------------
10. req.body
const userData = req.body;

No copy is made.

Both variables reference the same object.

req.body
     ▲
     │
userData

Changing one changes the other.

---------------------
11. Why use a variable?

Instead of writing:

User.create(req.body);

we write:

const userData = req.body;

Benefits:

easier to read
meaningful name
easier debugging
easier future modifications

------------------------
12. Why User.create() comes before the database

Never do this:

UserDB.createUser(req.body);

Instead:

const user = User.create(userData);

await UserDB.createUser(user);

The model guarantees:

sanitized data
validated data
consistent data shape

The database simply stores data.

----------------------
13. Separation of Concerns

Controller

Coordinates requests.

Model

Defines what a valid User is.

Database

Stores Users.

Each class has one responsibility.

------------------------
14. Why check if a user already exists?

Even though the database has:

unique: true

we still check first.

Advantages:

friendlier error messages
better user experience
business logic stays in the application
success path is clearer

The database constraint still protects against race conditions.

Both layers are important.

-----------------------
15. Race Conditions

Two users can submit the same email simultaneously.

Both checks may say:

No user found

Only one insert succeeds.

The second fails because the database is the final authority.

Never rely solely on an application check.

------------------------
16. Biggest Lesson Today

A controller is not "where the work happens."

It is the traffic controller.

Browser

↓

Router

↓

Controller

↓

Model

↓

Database

↓

Controller

↓

Browser

--------------------

⭐ Things I answered well today

✅ Functions are objects.

✅ handler and UserController.signup reference the same function.

✅ req.body and userData reference the same object.

✅ One request gets one response.

✅ User.create() prevents dirty data entering the database.

✅ Checking for an existing user improves user experience.

------------------------------

📌 Mental Model to Remember

When someone signs up:

Browser
    │
    ▼
Creates HTTP request
    │
    ▼
Express receives request
    │
    ▼
Router chooses controller
    │
    ▼
Controller coordinates
    │
    ▼
Model sanitizes + validates
    │
    ▼
Database stores
    │
    ▼
Controller responds
    │
    ▼
Browser displays result

--------------------------
(6 August)

1. bcrypt hashes are not deterministic

I originally thought the same password always produced the same hash.

It doesn't.

bcrypt generates a random salt for every password.

Example:

password123
↓
$2b$10$abc...

password123
↓
$2b$10$xyz...

Same password.

Different hashes.

This prevents attackers from seeing which users share passwords.

-----------------------
2. bcrypt.compare()

bcrypt stores the salt inside the hash.

When logging in:

await bcrypt.compare(password, user.password);

bcrypt:

a. Extracts the salt from the stored hash.
b. Hashes the entered password with that salt.
c. Compares the hashes.

------------------------
3. Never store plain-text passwords

Reasons:

Database leaks.
Developers or database administrators could read them.
Users often reuse passwords on multiple websites.
Good systems protect users even from trusted employees.

-------------------------
4. Mutating our object vs mutating req.body

Never modify incoming request data.

Instead:

const user = User.create(req.body);

creates our own application object.

Now we own it.

It is perfectly acceptable to do:

user.password = await bcrypt.hash(user.password, 10);

because user belongs to our application.

Golden Rule:

Don't modify data you don't own. 
Transform it into data you do own.

---------------------
5. Why we hash directly into user.password

Instead of

const hashedPassword = await bcrypt.hash(user.password, 10);

user.password = hashedPassword;

we wrote

user.password = await bcrypt.hash(user.password, 10);

Reason:

We're replacing one property of the User object.

The temporary variable doesn't add meaning unless it will be reused.

Rule:

Don't create variables just because you can. 
Create them because they improve understanding.

-----------------------
6. Request data's journey
Browser

↓

req.body

↓

User.create()

↓

Sanitize

↓

Validate

↓

User object

↓

Hash password

↓

Database

Notice the identity changes.

It starts as request data.

It ends as our application's User.

-------------------
7. Why not insert req.body directly?

Instead of

UserDB.createUser(req.body);

we do

UserDB.createUser(user);

because:

req.body belongs to the browser.
user belongs to us.
user has already been sanitized and validated.
It follows our schema.

------------------------
8. Controllers describe intentions

Controller:

Create User

Database:

Insert User into NeDB

Controller:

Find Customer

Database:

Query customers database

Controllers describe what the application wants.

Database classes describe how to perform it.

----------------------
9. Why use UserDB?

Instead of:

usersDB.insertAsync(user);

inside every controller,

we write:

UserDB.createUser(user);

Advantages:

Separation of concerns.
Easier maintenance.
Easier testing.
Easier database replacement.

If NeDB changes to PostgreSQL, only UserDB changes.

-------------------------
10. Why don't we store createUser() in a variable?

Instead of:

const newUser = await UserDB.createUser(user);

we simply write:

await UserDB.createUser(user);

because we don't use the returned value.

Only create variables when:

you'll read the value later,
you'll send it in the response,
you'll log it,
you'll branch on it.

Otherwise the variable adds clutter.

-------------------------
11. Why still use await?

Even if we don't use the returned value,

await UserDB.createUser(user);

is important.

We're waiting for the operation to finish,

not the value.

Without await, Express could redirect before the user has actually been saved.

--------------------------
12. The complete signup story
Browser submits form

↓

Express receives request

↓

req.body

↓

User.create()

↓

Sanitize

↓

Validate

↓

Find existing email

↓

Hash password

↓

Save user

↓

Redirect to dashboard

Every layer has a single responsibility.

--------------------------------
⭐ Favourite quote from today

Controllers describe the application's intentions. 

Database classes describe how those intentions are carried out.

---------------------------
