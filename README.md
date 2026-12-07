# Workaholic - Professional Job Portal & Networking Platform

<div align="center">

![Workaholic Logo](https://img.shields.io/badge/Workaholic-Professional%20Portal-blue?style=for-the-badge&logo=linkedin)
![React](https://img.shields.io/badge/React-18-blue?style=for-the-badge&logo=react)
![Node.js](https://img.shields.io/badge/Node.js-22-green?style=for-the-badge&logo=node.js)
![MySQL](https://img.shields.io/badge/MySQL-8.0-orange?style=for-the-badge&logo=mysql)
![License](https://img.shields.io/badge/License-ISC-green?style=for-the-badge)

*A modern, feature-rich job portal that bridges the gap between talented professionals and forward-thinking companies. Built with cutting-edge technology and designed for seamless user experience.*

[🚀 Live Demo](#) • [📖 Documentation](#) • [🐛 Report Issues](issues) • [💬 Discussions](discussions)

</div>

## 🌟 About Workaholic

Workaholic isn't just another job board - it's a comprehensive professional networking platform where careers are built and companies find their perfect matches. Whether you're a freelancer looking for exciting projects or a company seeking top talent, Workaholic streamlines the entire process with elegance and efficiency.

### 🎯 Our Mission

> *To create meaningful connections between talented professionals and innovative companies, fostering career growth and business success through technology-driven solutions.*

## ✨ Key Features

### 👥 For Professionals & Freelancers
- **🎨 Smart Profile Management**: Showcase your skills, experience and portfolio
- **🔍 Intelligent Job Discovery**: Find opportunities that match your expertise
- **⚡ Seamless Applications**: Apply to jobs with just a few clicks
- **📊 Application Tracking**: Monitor your application status in real-time
- **🤝 Professional Networking**: Connect with companies and fellow professionals
- **💼 Skill Management**: Add and showcase your technical skills with experience levels

### 🏢 For Companies & Recruiters
- **📝 Effortless Job Posting**: Create and manage job listings with ease
- **🎯 Talent Discovery**: Access a pool of qualified professionals
- **📋 Application Management**: Review and respond to applications efficiently
- **🏷️ Company Branding**: Build your employer brand with customizable profiles
- **📈 Analytics Dashboard**: Track recruitment metrics and insights
- **👥 Applicant Management**: Accept or reject candidates with professional communication

## 🛠 Tech Stack

### 🎨 Frontend (React 18)
```javascript
{
  "framework": "React 18",
  "stateManagement": "Redux Toolkit",
  "routing": "React Router v6",
  "icons": "Lucide React",
  "http": "Axios",
  "styling": "Custom CSS with LinkedIn-inspired design",
  "ui": "Responsive, Mobile-First Design"
}
```

### ⚙️ Backend (Node.js & Express)
```javascript
{
  "runtime": "Node.js 22+",
  "framework": "Express 5",
  "database": "MySQL 8.0",
  "authentication": "JWT",
  "security": "bcryptjs",
  "cors": "Configured CORS",
  "architecture": "RESTful API"
}
```

### 🗄️ Database
- **MySQL 8.0** with optimized schema design
- **Connection pooling** for performance
- **Prepared statements** for security
- **Relational integrity** with proper foreign keys

## 🚀 Quick Start

### 📋 Prerequisites
- **Node.js** 22+ and npm
- **MySQL** 8.0+
- **Git** for version control

### 🔧 Installation

#### 1. **Clone the repository**
```bash
git clone https://github.com/yourusername/Job-Portal-Professional-Network-LinkedIn-like-Lite-.git
cd Job-Portal-Professional-Network-LinkedIn-like-Lite-
```

#### 2. **Backend Setup**
```bash
cd job-portal-be
npm install

# Configure your database
cp .env.example .env
# Edit .env with your database credentials and a private JWT_SECRET.
# Generate a signing key locally with the following command.
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"

# Start the backend server
npm run dev
```

#### 3. **Frontend Setup**
```bash
cd job-portal-fe
npm install

# Start the frontend. Vite forwards /api to the local backend on port 5000.
npm start
```

#### 4. **Database Setup**
```bash
# Import the database schema
mysql -u root -p < database-setup.sql
```

### 🌐 Access the Application

- **Frontend**: [http://localhost:3000](http://localhost:3000)
- **Backend API**: [http://localhost:5000](http://localhost:5000)

## 📁 Project Structure

```
Job-Portal-Professional-Network-LinkedIn-like-Lite-/
├── 📂 job-portal-be/                 # Backend API Server
│   ├── 📂 controllers/               # Business logic handlers
│   │   ├── userController.js        # User operations
│   │   └── jobController.js         # Job operations
│   ├── 📂 routes/                    # API endpoints
│   │   ├── userRoutes.js             # User-related routes
│   │   └── jobRoutes.js              # Job-related routes
│   ├── 📂 middleware/                # Authentication & validation
│   ├── 📂 config/                    # Database configuration
│   ├── 📄 server.js                  # Main server file
│   └── 📄 .env                       # Environment variables
├── 📂 job-portal-fe/                 # React Frontend
│   ├── 📂 src/
│   │   ├── 📂 components/            # Reusable UI components
│   │   │   ├── Navbar.js             # Navigation component
│   │   │   └── Footer.js             # Footer component
│   │   ├── 📂 pages/                 # Page components
│   │   │   ├── Signin.js              # Login page
│   │   │   ├── Register.js            # Registration page
│   │   │   ├── Details.js             # User details form
│   │   │   ├── Company.js             # Company profile
│   │   │   └── Freelancer.js          # Freelancer profile
│   │   ├── 📂 redux/                 # State management
│   │   │   ├── userSlice.js           # User state
│   │   │   └── store.js               # Redux store
│   │   ├── 📂 utils/                 # Utility functions
│   │   │   └── axiosInstance.js       # API client
│   │   └── 📂 assets/                # Static assets
│   └── 📂 public/                    # Public files
├── 📄 database-setup.sql              # MySQL schema
└── 📄 README.md                      # This file
```

## 🔧 Configuration

### 🔐 Environment Variables

#### Backend (.env)
```env
# Database Configuration
DB_HOST=localhost
DB_USER=root
DB_PASS=your_password
DB_NAME=workaholic

# JWT Configuration
JWT_SECRET=<your-generated-private-key>

# Server Configuration
PORT=5000
NODE_ENV=development
```

Set `FRONTEND_URL` on the API to enable browser access from your frontend's exact origin. In production, leaving it unset allows only same-origin browser reads. Local development defaults to `http://localhost:3000`.

Login and registration each allow 10 requests per client IP per 15 minutes per API process. Behind a reverse proxy, set `TRUSTED_PROXY_CIDRS` to the comma-separated addresses or CIDR ranges of the proxies you control so Express can identify the client IP. Leave it unset for direct connections.

#### Frontend (.env)
```env
# Leave empty for local development or a deployment serving /api on the same origin.
# For a separately hosted API, set its origin in the deployment environment.
VITE_APP_BASE_URL=
```

## Password recovery

On the sign-in page, choose **Forgot password?** to open `/forgot-password`. The email links to `/reset-password#token=...`. URL fragments stay in the browser during page requests. The form sends the token to the API only when submitting a new password.

### Existing database

Apply the additive migration once with a MySQL account that can create tables, before starting the updated API. From the repository root, open the MySQL client and run:

```sql
USE workaholic;
SOURCE migrations/2026-11-19-password-recovery.sql;
```

Fresh installations get the table from `database-setup.sql`. The API account needs its usual SELECT, INSERT and UPDATE privileges on the recovery table.

### Email delivery

Set these values in `job-portal-be/.env`, then restart the API. Use your SMTP provider's authorized sender and credentials. Keep secrets in the deployment environment.

```dotenv
FRONTEND_URL=http://localhost:3000
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_FROM=Workaholic <accounts@example.com>
SMTP_USER=
SMTP_PASS=
```

For deployment, set `FRONTEND_URL` to the public HTTPS origin of the React app and configure the host to serve the app on direct visits to both recovery routes. Port 465 uses implicit TLS. Port 587 requires STARTTLS in production. For local testing, point the host and port at a local SMTP capture service and use its inbox.

Reset links expire after 30 minutes. Each new request replaces the previous link for that account. The database stores a SHA-256 digest of the random token. A successful reset consumes it, updates the bcrypt password hash and revokes earlier sessions in one database statement. A valid email submission receives the same response for an existing or unknown account. The API limits requests per client IP per 15 minutes (10 link requests and 20 reset submissions). Limits are in memory per API process. When deploying behind a reverse proxy, configure Express to trust only your known proxy hops so IP limits reflect the client.

## Professional network release

The new screens are Feed, My Network, search, public profiles and threaded messages. Account settings links to the public profile editor. Invitations, likes, comments and application decisions are scoped to the signed-in account. Members can read their existing conversations after disconnecting. Sending a new message requires an accepted connection.

### Upgrade and image storage

Use Node.js 22 LTS or newer. Install backend dependencies with `npm ci`. For an existing database, apply the prior sessions and job owners migration first. Pause writes, back up the database and run [the network migration](migrations/2026-12-07-professional-network.sql) in the application database before deploying both apps. Then run [the post engagement migration](migrations/2026-12-07-post-engagement.sql) to backfill repost counts and index post text. Apply [the notification inbox migration](migrations/2026-12-07-notification-inbox.sql) after the network migration. Fresh installations use `database-setup.sql`. The database migration account needs table, routine and trigger privileges. Existing messages are assigned to conversations and existing notifications are linked to their account IDs.

Set these on the backend for uploads:

| Variable | Value |
| --- | --- |
| `S3_BUCKET` | Private bucket for profile photos and post images |
| `S3_REGION` | AWS region or `auto` for Cloudflare R2 |
| `S3_ENDPOINT` | R2 account endpoint or omit for AWS S3 |
| `S3_ACCESS_KEY` and `S3_SECRET_KEY` | Bucket-scoped credentials or use an AWS role |

Allow the frontend origin to PUT objects with the `Content-Type` header in bucket CORS. Give the backend permission to read, write and delete objects. Expire abandoned objects under `staging/` after one day. The browser uploads JPEG, PNG or WebP files up to 5 MiB through five-minute signed URLs. The API verifies the image and stores a normalized copy under a new key. Read URLs expire after 15 minutes. Replaced photos and images belonging to deleted accounts or posts are queued for cleanup.

### API entry points

| Feature | Entry points |
| --- | --- |
| Profiles | Public `GET /api/users/profile/:userId`. Edit your profile at `PUT /api/users/profile`. Experience, education, photo uploads and skill endorsements are under `/api/users`. |
| Connections | `/api/connections` lists accepted connections. `/pending`, `/sent`, `/suggestions` and `/status/:userId` provide the other network views. |
| Feed | `/api/posts/feed` and `/api/posts/user/:userId` return a `nextCursor`. Posts support public or connections-only visibility, images, likes, comments, one level of replies and reposts. |
| Notifications | `/api/notifications` returns 20 items ordered newest first. Use `before` for older items. Individual read, read-all and unread-count routes are available. Read items older than 90 days are cleaned up hourly. |
| Search | `/api/search?q=...` previews five people and five jobs. `/users` and `/jobs` under that path offer pagination. Job filters include type, experience level, location and remote availability. |
| Messages | `POST /api/messages/conversations` takes `userId`. The conversations endpoint lists threads. Each thread supports reading, sending and marking messages read. Use `before` for older messages. |

## December 7 database upgrade

For existing installations, pause API writes and apply [the sessions and job ownership migration](migrations/2026-12-07-sessions-and-job-owners.sql) in the application database before starting this API version. New installations use `database-setup.sql`. The migration backfills missing job owner IDs from matching accounts and stops on unresolved ownership. Foreign keys also require existing application, saved job, message and notification emails to belong to accounts. Resolve any reported inconsistencies before retrying. The migration can be rerun.

### Sessions and operations

Registration and login issue a 15-minute bearer token and a rotating HttpOnly refresh cookie with a seven-day database expiry. The browser renews an expired token and retries the request once. Password reset invalidates prior access and refresh tokens. Sign-out revokes the current refresh token. Serve the production frontend and API over HTTPS. The existing same-origin API proxy avoids third-party cookie restrictions. Set `FRONTEND_URL` for a separately hosted frontend.

| Endpoint | Use |
| --- | --- |
| `POST /api/users/refresh` | Send the refresh cookie, previous bearer token and `X-Requested-With: Workaholic` to renew. |
| `POST /api/users/logout` | Send the refresh cookie and the same header to revoke renewal. |
| `DELETE /api/users/account` | Confirm the current password to delete the authenticated account and dependent records. |
| `GET /health` | Returns 200 when the database responds or 503 when unavailable. |
| `GET /api/jobs/saved` | List the signed-in freelancer's saved jobs. |
| `POST` or `DELETE /api/jobs/:jobId/save` | Save or remove a job. |
| `GET /api/users/notifications` | List the account's application decisions. |
| `PUT /api/users/notifications/:id/read` | Mark a notification as read. |
| `GET` or `POST /api/users/messages` | Read your messages or send `{ applicationId, message }` to a connected member on an application. |

The saved jobs and legacy message lists return up to 50 records newest first. Notifications return up to 20. Use the last record's ID as the exclusive `before` cursor. Creating or updating a posting accepts `job_type`, `salary_range`, `experience_level` and `remote_work`. Existing clients can omit these fields when editing a posting.

The API writes structured JSON logs to stdout. Set `LOG_LEVEL` to control verbosity. Request logs include the route pattern, status, duration and a request ID. Credentials, request bodies and query strings are excluded.

## Database schema

The `workaholic` database uses `utf8mb4` and `utf8mb4_unicode_ci`. The definitions below include all tables, columns, defaults, constraints and indexes from the installation script. [Full installation SQL](database-setup.sql)

<details>
<summary><code>user_login</code></summary>

```sql
CREATE TABLE IF NOT EXISTS user_login (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_user_email (user_email),
    INDEX idx_created_at (created_at)
);
```

</details>

<details>
<summary><code>password_recovery</code></summary>

```sql
CREATE TABLE IF NOT EXISTS password_recovery (
    user_id INT PRIMARY KEY,
    token_hash BINARY(32) UNIQUE,
    expires_at DATETIME,
    session_version INT UNSIGNED NOT NULL DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES user_login(id) ON DELETE CASCADE
) ENGINE=InnoDB;
```

</details>

<details>
<summary><code>refresh_tokens</code></summary>

```sql
CREATE TABLE IF NOT EXISTS refresh_tokens (
    token_hash BINARY(32) PRIMARY KEY,
    user_id INT NOT NULL,
    session_version INT UNSIGNED NOT NULL,
    expires_at DATETIME NOT NULL,
    INDEX idx_refresh_expiry (expires_at),
    FOREIGN KEY (user_id) REFERENCES user_login(id) ON DELETE CASCADE
) ENGINE=InnoDB;
```

</details>

<details>
<summary><code>user_details</code></summary>

```sql
CREATE TABLE IF NOT EXISTS user_details (
    user_id INT PRIMARY KEY,
    name VARCHAR(255),
    age INT,
    role ENUM('freelancer', 'company', 'admin') DEFAULT NULL,
    company_name VARCHAR(255),
    location VARCHAR(255),
    companies JSON,
    details_completed TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES user_login(id) ON DELETE CASCADE,
    INDEX idx_role (role),
    INDEX idx_company_name (company_name),
    INDEX idx_location (location),
    INDEX idx_details_completed (details_completed)
);
```

</details>

<details>
<summary><code>freelancer_details</code></summary>

```sql
CREATE TABLE IF NOT EXISTS freelancer_details (
    user_id INT PRIMARY KEY,
    name VARCHAR(255),
    skills_json JSON,
    experience TEXT,
    portfolio_url VARCHAR(500),
    hourly_rate DECIMAL(10,2),
    availability_status ENUM('available', 'busy', 'unavailable') DEFAULT 'available',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES user_login(id) ON DELETE CASCADE,
    INDEX idx_availability (availability_status),
    INDEX idx_hourly_rate (hourly_rate)
);
```

</details>

<details>
<summary><code>jobs</code></summary>

```sql
CREATE TABLE IF NOT EXISTS jobs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    location VARCHAR(255) NOT NULL,
    company_id INT NOT NULL,
    company_name VARCHAR(255),
    CONSTRAINT fk_jobs_owner FOREIGN KEY (company_id) REFERENCES user_login(id) ON DELETE CASCADE,
    job_type ENUM('full-time', 'part-time', 'contract', 'freelance', 'internship') DEFAULT 'full-time',
    salary_range VARCHAR(100),
    experience_level ENUM('entry', 'mid', 'senior', 'executive') DEFAULT 'mid',
    remote_work TINYINT(1) DEFAULT 0,
    status ENUM('active', 'closed', 'draft') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_company_id (company_id),
    INDEX idx_location (location),
    INDEX idx_job_type (job_type),
    INDEX idx_experience_level (experience_level),
    INDEX idx_status (status),
    INDEX idx_created_at (created_at),
    FULLTEXT idx_job_search (title, description)
);
```

</details>

<details>
<summary><code>job_applications</code></summary>

```sql
CREATE TABLE IF NOT EXISTS job_applications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    job_id INT NOT NULL,
    user_email VARCHAR(255) NOT NULL,
    cover_letter TEXT,
    resume_url VARCHAR(500),
    expected_salary DECIMAL(10,2),
    availability_date DATE,
    status ENUM('pending', 'reviewing', 'accepted', 'rejected', 'withdrawn') DEFAULT 'pending',
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_job_applications_user_email FOREIGN KEY (user_email) REFERENCES user_login(user_email) ON DELETE CASCADE,
    FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
    INDEX idx_job_id (job_id),
    INDEX idx_user_email (user_email),
    INDEX idx_status (status),
    INDEX idx_applied_at (applied_at),
    UNIQUE KEY unique_application (job_id, user_email)
);
```

</details>

<details>
<summary><code>companies</code></summary>

```sql
CREATE TABLE IF NOT EXISTS companies (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNIQUE,
    company_name VARCHAR(255) NOT NULL,
    industry VARCHAR(100),
    company_size ENUM('1-10', '11-50', '51-200', '201-500', '500+'),
    website VARCHAR(500),
    description TEXT,
    logo_url VARCHAR(500),
    headquarters VARCHAR(255),
    founded_year INT,
    company_type ENUM('startup', 'sme', 'enterprise', 'agency') DEFAULT 'sme',
    verification_status ENUM('pending', 'verified', 'rejected') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES user_login(id) ON DELETE CASCADE,
    INDEX idx_company_name (company_name),
    INDEX idx_industry (industry),
    INDEX idx_verification_status (verification_status),
    INDEX idx_company_type (company_type)
);
```

</details>

<details>
<summary><code>saved_jobs</code></summary>

```sql
CREATE TABLE IF NOT EXISTS saved_jobs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_email VARCHAR(255) NOT NULL,
    job_id INT NOT NULL,
    saved_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_saved_jobs_user_email FOREIGN KEY (user_email) REFERENCES user_login(user_email) ON DELETE CASCADE,
    FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
    INDEX idx_user_email (user_email),
    INDEX idx_job_id (job_id),
    UNIQUE KEY unique_save (user_email, job_id)
);
```

</details>

<details>
<summary><code>messages</code></summary>

```sql
CREATE TABLE IF NOT EXISTS messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sender_email VARCHAR(255) NOT NULL,
    receiver_email VARCHAR(255) NOT NULL,
    job_id INT,
    subject VARCHAR(255),
    message TEXT NOT NULL,
    message_type ENUM('inquiry', 'application_followup', 'offer', 'general') DEFAULT 'general',
    is_read TINYINT(1) DEFAULT 0,
    sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_messages_sender_email FOREIGN KEY (sender_email) REFERENCES user_login(user_email) ON DELETE CASCADE,
    CONSTRAINT fk_messages_receiver_email FOREIGN KEY (receiver_email) REFERENCES user_login(user_email) ON DELETE CASCADE,
    FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE SET NULL,
    INDEX idx_sender (sender_email),
    INDEX idx_receiver (receiver_email),
    INDEX idx_job_id (job_id),
    INDEX idx_is_read (is_read),
    INDEX idx_sent_at (sent_at)
);
```

</details>

<details>
<summary><code>notifications</code></summary>

```sql
CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_email VARCHAR(255) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    notification_type ENUM('application_update', 'message', 'job_recommendation', 'system') DEFAULT 'system',
    related_id INT,
    is_read TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notifications_user_email FOREIGN KEY (user_email) REFERENCES user_login(user_email) ON DELETE CASCADE,
    INDEX idx_user_email (user_email),
    INDEX idx_notification_type (notification_type),
    INDEX idx_is_read (is_read),
    INDEX idx_created_at (created_at)
);
```

</details>

Additional composite indexes in the installation script:

- `idx_jobs_location_type` on `jobs(location, job_type, status)`
- `idx_applications_status_date` on `job_applications(status, applied_at)`
- `idx_messages_unread` on `messages(receiver_email, is_read, sent_at)`

| Database object | Purpose |
| --- | --- |
| View `active_jobs_with_company` | Active postings with company industry, size and type, ordered by posting date descending. |
| View `user_applications_detail` | Applications joined to their job title, company, location, salary range and job type, ordered by application date descending. |

The company dashboard and active jobs view count application rows directly. After deploying the updated API to all instances, apply [the application count migration](migrations/2026-12-06-derive-application-count.sql) to the existing application database. It updates the view before removing the obsolete triggers and cached column. Fresh installs use the updated schema directly.

## 🎯 API Endpoints

### 🔐 Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/users/register` | User registration |
| `POST` | `/api/users/login` | User login |
| `POST` | `/api/users/forgot-password` | Request a reset link with `{"user_email":"name@example.com"}` |
| `POST` | `/api/users/reset-password` | Submit the emailed token and new password as `{"token":"...","password":"..."}` |
| `GET` | `/api/users/profile` | Get your own profile (Bearer token) |
| `PUT` | `/api/users/update` | Update user profile |

### 💼 Jobs
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/jobs` | Get all jobs |
| `POST` | `/api/jobs/create` | Create new job |
| `PUT` | `/api/jobs/:id` | Update job |
| `DELETE` | `/api/jobs/:id` | Delete job |
| `GET` | `/api/jobs/:id/applications` | Get job applications |

## 🔐 Security Features

- **🛡️ JWT Authentication**: Secure token-based authentication
- **🔐 Password Hashing**: bcryptjs for secure password storage
- **🌐 CORS Protection**: Configured for allowed origins
- **✅ Input Validation**: Comprehensive input sanitization
- **🚫 SQL Injection Prevention**: Prepared statements throughout

## 🎨 UI/UX Highlights

### 📱 Responsive Design
- **Mobile-First Approach**: Works seamlessly on all devices
- **LinkedIn-Inspired Interface**: Professional, familiar design
- **Smooth Animations**: Micro-interactions for better UX
- **Accessibility**: WCAG compliant components

### ⚡ Performance
- **Optimized Components**: Efficient React rendering
- **Lazy Loading**: Improved initial load time
- **API Caching**: Reduced server requests
- **Bundle Optimization**: Minimized production builds

## 🤝 Contributing

We welcome contributions from the community! Here's how you can help:

### 🚀 Getting Started
1. **Fork the repository**
2. **Create a feature branch** (`git checkout -b feature/amazing-feature`)
3. **Commit your changes** (`git commit -m 'Add amazing feature'`)
4. **Push to the branch** (`git push origin feature/amazing-feature`)
5. **Open a Pull Request**

### 📝 Development Guidelines
- Follow the existing code style and conventions
- Write meaningful commit messages
- Add tests for new features
- Update documentation as needed
- Ensure all tests pass before submitting

### 🐛 Bug Reports
- Use the issue template for bug reports
- Provide clear steps to reproduce
- Include screenshots if applicable
- Specify your environment details

## 📊 Project Status

<div align="center">

![Build Status](https://img.shields.io/badge/Build-Passing-brightgreen?style=flat-square)
![Coverage](https://img.shields.io/badge/Coverage-85%25-green?style=flat-square)
![Version](https://img.shields.io/badge/Version-1.0.0-blue?style=flat-square)
![Last Commit](https://img.shields.io/badge/Last%20Commit-Today-blue?style=flat-square)

</div>

## 📝 License

This project is licensed under the **ISC License** - see the [LICENSE](LICENSE) file for details.

```
ISC License

Copyright (c) 2024 Workaholic Team

Permission to use, copy, modify and/or distribute this software for any purpose
with or without fee is hereby granted, provided that the above copyright notice
and this permission notice appear in all copies.
```

## 🙏 Acknowledgments

- **React Team** for the amazing framework
- **Express.js** for the robust backend framework
- **MySQL** for the reliable database system
- **Lucide React** for beautiful icons
- **Open Source Community** for the incredible tools and libraries

## 📞 Support & Contact

Have questions or need help? We're here for you:

- **📧 Email**: [support@workaholic.com](mailto:support@workaholic.com)
- **🐛 GitHub Issues**: [Report bugs here](issues/new)
- **💬 Discussions**: [Join our community](discussions)
- **📖 Documentation**: [Check our wiki](wiki)

---

<div align="center">

**Built with ❤️ by passionate developers who believe in creating meaningful connections between talent and opportunity.**

*Your career journey starts here. Let's build something amazing together!*

[⭐ Star this repo](stargazers) • [🍴 Fork this repo](fork) • [📧 Follow us](https://twitter.com/workaholic)

</div>
