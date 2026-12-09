Browser sends GET "/" Request hits your Express. Morgan (logging middleware) runs Morgan logs the incoming request (method, URL, status later). 

Home page route runs and responds A route handler (e.g., app.get("/", ...) or HomeController.index) renders the home view and sends HTML back. 
Browser receives and displays the home page. 

Browser sends GET "/login" New request hits Express. 

Morgan logs the /login request (again, as it does for every request). 

Login page route runs and responds A route handler (e.g., app.get("/login", LoginController.show)) renders the login view and sends HTML. 

Browser receives and displays the login page. 

User submits the form: POST "/login" Browser sends form data in the request body. 

Body-parsing middleware runs (e.g., express.urlencoded({ extended: false })) It parses the URL-encoded body and populates req.body with { email, password } (or whatever your form fields are). 
This happens before your login route handler. 

Login route handler runs (e.g., app.post("/login", LoginController.login)) 
Inside this handler: It checks credentials (e.g., compares password with hash). 

If valid, it creates a session and sets req.session.userId = user._id. Then it redirects (e.g., res.redirect("/dashboard")). 

Browser follows the redirect: GET "/dashboard" This is a new request. 

The browser now sends GET "/dashboard". 

Morgan logs the /dashboard request. 

Session middleware runs It reads the session cookie, loads the session, and makes req.session available. requireAuth middleware runs on /dashboard It reads req.session.userId. 

It loads the user from the database. 

It attaches req.user = user. If no user / no session, it redirects to /login instead. 

Dashboard route handler runs (e.g., app.get("/dashboard", requireAuth, DashboardController.index)) It calls res.render("dashboard"). 

The view engine (EJS) renders the template with the data (including res.locals and any locals you pass). 

Dashboard HTML is sent to the browser Browser receives and displays the dashboard view. So the corrected sequence is:

GET "/" → home page GET "/login" → login page POST "/login" → verify, create session, redirect to /dashboard GET "/dashboard" → session + requireAuth → dashboard controller → dashboard view sent to browser.

Browser

↓

GET /dashboard

↓

Express

↓

Morgan

↓

Session Middleware

↓

requireAuth

↓

res.locals Middleware

↓

DashboardController

↓

res.render("dashboard")

↓

EJS

↓

HTML

↓

Browser