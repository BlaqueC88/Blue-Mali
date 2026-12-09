Finly Apprenticeship - Day 3 Notes

Date: 5 August

1. Login vs Signup
Signup creates a new user in the database.
Login does not create anything.
Login only:
Reads the submitted email and password.
Finds the user.
Verifies the password.
Creates a session.
Redirects the user.

***********
2. Login Controller Flow
Browser
    │
    ▼
POST /login
    │
    ▼
Read req.body
    │
    ▼
Find user by email
    │
    ▼
User exists?
    │
 ┌──┴─────┐
 │        │
No       Yes
 │        │
 ▼        ▼
Render   Compare password
Login        │
             ▼
      Password correct?
         ┌───┴────┐
         │        │
        No       Yes
         │        │
         ▼        ▼
      Render   Create session
      Login        │
                   ▼
            Redirect dashboard

**************
3. Why === Cannot Compare Passwords

The browser sends:

password123

The database stores:

$2b$10$...

These values are completely different.

Instead of comparing strings directly:

password === user.password

bcrypt hashes the incoming password using the same salt information stored in the hash and checks whether the results match.

await bcrypt.compare(password, user.password);

***************
4. Why Store userId in the Session?

Instead of storing:

req.session.email

or

req.session.name

we store:

req.session.userId

Reasons:

User IDs are unique.
IDs don't change.
Emails can change.
Usernames can change.
One ID lets us retrieve all current user information from the database.

***************
5. What Is a Session?

Think of a mechanic's job card.

Customer logs in.

Server creates:

Session

↓

userId = 42

The browser stores only the session identifier (usually in a cookie).

Every future request automatically includes that identifier.

The server looks up the session and knows:

"This request belongs to User 42."

The password is not sent on every request.

******************
6. Why IP Addresses Are Not Used

IP addresses change.

Examples:

Home Wi-Fi
Mobile data
Office network

Multiple people can even share the same public IP.

Instead, browsers send a session identifier (stored in a cookie).

********************
7. The Browser Does More Than Display Pages

The browser also:

Stores cookies.
Sends cookies automatically.
Stores local data.
Handles navigation history.
Caches files.

It's much more than just a page viewer.

********************
8. Who Creates req?

The complete flow:

Browser

↓

HTTP Request

↓

Node.js receives request

↓

Express enhances it

↓

Middleware modifies it

↓

Controller uses it

The browser creates the HTTP request.

Node.js creates the underlying request object.

Express adds helpful functionality.

********************
9. Middleware

Middleware receives:

req
res
next

It can:

Read data.
Add data.
Modify data.
Stop the request.
Pass control onward.

Example:

req.user = user;

Every following middleware and controller can access:

req.user

because they all receive the same request object.

******************
10. Middleware Uses Reference Values

Middleware does not create copies.

Each middleware receives the same request object.

Example:

Middleware A

req.name = "Blaque"

↓

Middleware B

req.name = "Alex"

↓

Middleware C

console.log(req.name)

Output:

Alex

Because Middleware B changed the same object.

*********************
11. Understanding next()

next() means:

"I'm finished for now. Give the same request to the next middleware."

Execution continues after next() returns.

Example:

console.log("Before");

next();

console.log("After");

If another middleware prints:

console.log("Inside");

Output:

Before
Inside
After

********************
12. Logout

Login creates a session:

req.session.userId = user._id;

Logout destroys it:

req.session.destroy(() => {
    res.redirect("/");
});

Destroying the session is cleaner than manually deleting individual properties.

*********************
13. Concepts vs Library APIs

Concepts are worth deeply understanding:

Objects
References
Functions
Async/await
Middleware
Sessions

Library methods are okay to look up:

NeDB:

findOneAsync()
insertAsync()
updateAsync()
removeAsync()

bcrypt:

hash()
compare()

express-session:

req.session
destroy()

Good developers remember concepts and consult documentation for APIs.

******************
14. Offline Documentation

For limited data, build an offline library.

Example:

Docs/

Express
bcrypt
express-session
NeDB
Tailwind
EJS
Morgan

For each package:

Read the documentation once.
Save it offline.
Create a one-page cheat sheet of the methods you actually use.

*******************
🌟 Biggest Lessons from Day 3

Middleware isn't magic—it's JavaScript passing the same request object through a pipeline.

Sessions identify logged-in users without repeatedly sending passwords.

IDs are stable; names and emails are not.

next() hands control to the next middleware and execution resumes afterward.

Understanding programming concepts is more valuable than memorizing library methods.
