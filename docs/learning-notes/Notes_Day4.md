Apprenticeship Notes – Day 4
Theme: Thinking Like Express
1. Middleware is a Pipeline

Express doesn't randomly execute functions.

Every request moves through a pipeline.

Browser
    ↓
Express
    ↓
Middleware
    ↓
Controller
    ↓
View Engine (EJS)
    ↓
HTML
    ↓
Browser

Think of middleware as stations on a production line.

Each station either:

adds information,
makes a decision,
finishes the request,
or passes it to the next station.

<!--  -->

2. Middleware Has Dependencies

One middleware can create data that another middleware depends on.

Example:

Session Middleware
        ↓
requireAuth
        ↓
res.locals Middleware
        ↓
Controller

requireAuth creates:

req.user

The next middleware uses it:

res.locals.user = req.user;

If these are swapped:

res.locals.user = req.user;

runs before req.user exists.

Result:

res.locals.user === undefined

Order matters because of dependencies.

<!--  -->

3. res.locals

res.locals is an object created by Express.

It exists for this response only.

Anything placed inside it becomes available to EJS automatically.

Example:

res.locals.user = req.user;
res.locals.version = "1.0.0";

Later:

res.render("dashboard");

EJS already has access to:

user
version

No need to repeatedly pass them into every res.render().

<!--  -->

4. Middleware Isn't Only for Security

Middleware can:

log requests,
parse request bodies,
manage sessions,
authenticate users,
authorize users,
prepare data for views,
or perform any repeated task.

Think of middleware as preparing the request/response pipeline, not just protecting routes.

<!--  -->

5. Avoid Duplication

Instead of writing:

res.render("dashboard", {
    user: req.user
});

in every controller,

prepare it once:

res.locals.user = req.user;

Controllers become:

res.render("dashboard");

Cleaner.
Less repetition.
Less chance of bugs.

<!--  -->

6. Global Authentication

Instead of protecting every router separately:

router.use(requireAuth);

a cleaner architecture is:

app.use("/auth", authRouter);

app.use(requireAuth);

app.use("/dashboard", dashboardRouter);
app.use("/customers", customerRouter);
app.use("/invoices", invoiceRouter);

Everything below requireAuth is automatically protected.

Public routes stay above it.

<!--  -->

7. Middleware Order

Express executes middleware in the order it is registered.

Example:

A
↓

B
↓

Controller

Output:

A
B
Controller

Not because middleware is special,
but because Express walks through the pipeline from top to bottom.

<!--  -->

8. The Golden Rule

Every middleware must do exactly one of these:

Continue:

next();

OR

Finish the request:

res.send(...)
res.render(...)
res.redirect(...)
res.json(...)

If it does neither,

the request hangs forever.

<!--  -->

9. The Complete Login Flow
  1.  Browser requests /login.
  2.  Express serves the login page.
  3.  User submits credentials.
  4.  Browser sends POST /login.
  5.  Body parser creates req.body.
  6.  Login controller verifies credentials.
  7.  Session is created.
  8.  Browser is redirected.
  9.  Browser requests /dashboard.
  10. Session middleware loads the session.
  11. requireAuth loads the current user.
  12. req.user is attached.
  13. res.locals.user is prepared.
  14. Controller calls:
        res.render("dashboard");
  15. Express passes res.locals to EJS.
  16. EJS produces HTML.
  17. Browser displays the page.

<!--  -->

10. Mental Models

Think of Express as a conveyor belt.

Each middleware adds something to the request before handing it to the next stage.

Or, using the workshop analogy:

Reception creates the job card (req).
Different departments add information (req.body, req.session, req.user).
Reception writes key details onto the workshop noticeboard (res.locals).
The mechanic (controller) finishes the work.
The customer (browser) receives the completed vehicle (HTML).

<!--  -->

⭐ Biggest Lessons

Understand the flow, not just the syntax.
Think about dependencies between middleware.
Middleware should each have one responsibility.
Reduce duplication wherever possible.
Architecture matters more than filenames (index.js vs app.js).
Learn the machine first; the code becomes much easier to understand afterward.