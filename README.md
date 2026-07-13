# Seva Sanvad - Citizen Feedback Platform

A comprehensive citizen feedback platform for Maharashtra Government's Aaple Sarkar Seva Kendra (ASSK) centers, built with modern web technologies and following Government of India's GIGW 3.0 compliance standards.

## 🏛️ Project Overview

Seva Sanvad is a government digital transformation initiative that enables citizens to provide feedback about services received at ASSK centers. The platform features multi-tier escalation workflows, real-time dashboards, and comprehensive reporting capabilities for government officials at various hierarchical levels.

### Key Features

- **QR Code-Based Feedback**: Citizens can scan QR codes to submit feedback
- **Multi-Level Escalation**: Automatic escalation from Tahsildar → SDO → Dy Collector → Collector
- **Role-Based Dashboards**: Customized views for different government officials
- **Real-Time Analytics**: Live monitoring and performance metrics
- **Bilingual Support**: English and Marathi language support
- **GIGW 3.0 Compliance**: Full compliance with Government of India web guidelines
- **Security First**: OWASP Top 10 mitigation, audit logging, MFA support

## 🏗️ Architecture

### Technology Stack

**Frontend:**
- Next.js 15 with TypeScript
- TailwindCSS with Shadcn UI components
- Progressive Web App (PWA) capabilities
- Accessibility-first design (WCAG 2.1 AA)

**Backend:**
- Node.js with Express.js
- TypeScript for type safety
- PostgreSQL database with comprehensive audit trails
- Redis for caching and session management

**Infrastructure:**
- Docker containerization
- AWS EC2 deployment ready
- Nginx reverse proxy configuration
- Automated backup and monitoring

### Project Structure

```
code/
├── shared/                 # Shared TypeScript types
├── frontend/               # Next.js 15 app (App Router, next-intl, Shadcn UI) — implemented
├── backend/                # Express.js API server (TypeScript) — implemented
│   └── src/database/       # schema.sql, migrations/, seed.sql, setup scripts
├── docker-compose.yml      # Optional local stack (not required for local dev)
├── RUNBOOK.md              # Verified local setup & seeded credentials
├── package.json            # Root workspace configuration
└── README.md               # This file
```

> Infrastructure (Nginx/Terraform/prod compose) is planned but not yet in the repo.

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ and npm 9+
- PostgreSQL 15+
- Redis 7+
- Docker and Docker Compose (optional but recommended)

### Option 1: Docker Development (Recommended)

1. **Clone and navigate to the project:**
```bash
cd /Users/atharvanimbalkar/test/Seva\ Sanvad/seva-sanvad/code
```

2. **Start services with Docker:**
```bash
docker-compose up -d postgres redis
```

3. **Install dependencies:**
```bash
npm install
```

4. **Setup environment variables:**
```bash
cp .env.example .env
# Edit .env with your configuration
```

5. **Initialize database:**
```bash
# Additive, idempotent seed for an existing dev DB (recommended):
npm run db:seed
# OR full reset (DESTRUCTIVE — drops & recreates all tables, then migrates + seeds):
npm run db:setup
```
Seeded logins use password `admin123` (log in with the email as username). See
[RUNBOOK.md](RUNBOOK.md) for credentials, ports, and the demo kiosk.

6. **Start development servers:**
```bash
npm run dev
```

### Option 2: Manual Setup

1. **Install and configure PostgreSQL:**
```bash
# Install PostgreSQL 15
# Create database: seva_sanvad
# Create user with appropriate permissions
```

2. **Install and configure Redis:**
```bash
# Install Redis 7
# Start Redis server
```

3. **Setup project:**
```bash
npm install
cp .env.example .env
# Configure database and Redis connections in .env
npm run db:setup
npm run db:seed
npm run dev
```

## 🌐 API Documentation

### Available Endpoints

The backend server exposes the following API endpoints:

- **Authentication**: `/api/v1/auth/*` - User login, logout, token refresh
- **Feedback Management**: `/api/v1/feedback/*` - Submit, view, update feedback
- **User Management**: `/api/v1/users/*` - User CRUD operations
- **ASSK Centers**: `/api/v1/assk/*` - Center management
- **Escalations**: `/api/v1/escalations/*` - Escalation workflows
- **Dashboards**: `/api/v1/dashboard/*` - Analytics and reporting
- **Health Checks**: `/api/v1/health/*` - System health monitoring

### API Documentation

When running in development mode, comprehensive API documentation is available at:
```
http://localhost:8000/api/docs
```

## 🗄️ Database Schema

The database includes comprehensive tables for:

- **Administrative Hierarchy**: Districts, Talukas, Villages
- **ASSK Infrastructure**: Centers, VLEs (Village Level Entrepreneurs)  
- **User Management**: Multi-role user system with geographic constraints
- **Feedback System**: Submissions, status tracking, history
- **Escalation Workflows**: Multi-level escalation with automated triggers
- **Audit & Security**: Comprehensive audit trails and security logs

### Key Features:
- **Automatic Audit Triggers**: All changes are logged automatically
- **Geographic Constraints**: Role-based access tied to administrative boundaries  
- **Status Validation**: Business rule enforcement via database triggers
- **Performance Optimized**: Comprehensive indexing strategy
- **7-Year Retention**: Audit logs retained per government requirements

## 🔐 Security Features

### OWASP Top 10 Mitigation
- **A01 Broken Access Control**: Role-based access with geographic constraints
- **A02 Cryptographic Failures**: Bcrypt password hashing, JWT tokens
- **A03 Injection**: Parameterized queries, input validation
- **A04 Insecure Design**: Security-first architecture, threat modeling
- **A05 Security Misconfiguration**: Secure defaults, regular updates
- **A06 Vulnerable Components**: Dependency scanning, regular updates
- **A07 Authentication Failures**: MFA support, account lockout
- **A08 Software Integrity**: Code signing, secure deployment
- **A09 Logging Failures**: Comprehensive audit logging
- **A10 Server-Side Request Forgery**: Input validation, allowlists

### Additional Security Measures
- **Rate Limiting**: API endpoint protection
- **GIGW 3.0 Headers**: Government compliance headers
- **Audit Logging**: Comprehensive activity tracking
- **Session Security**: Secure session management with Redis
- **Input Sanitization**: XSS and injection prevention

## 📊 Monitoring & Health Checks

### Health Endpoints
- **Basic Health**: `GET /api/v1/health` - Overall system status
- **Readiness**: `GET /api/v1/health/ready` - Kubernetes readiness probe
- **Liveness**: `GET /api/v1/health/live` - Kubernetes liveness probe
- **System Info**: `GET /api/v1/health/system` - Detailed system metrics

### Logging
- **Structured JSON Logging**: Consistent log format across services
- **Log Rotation**: Daily rotation with configurable retention
- **Security Logs**: Separate security event logging
- **Audit Trails**: Database and file-based audit logging
- **Performance Metrics**: Response time and throughput tracking

## 🏛️ Government Compliance

### GIGW 3.0 Compliance
- ✅ **Accessibility**: WCAG 2.1 AA compliance
- ✅ **Security Headers**: All required security headers implemented
- ✅ **Data Classification**: Government data handling standards  
- ✅ **Audit Requirements**: 7-year audit trail retention
- ✅ **Multilingual**: English and Marathi language support
- ✅ **Mobile First**: Responsive design for all devices

### Data Protection
- **Personal Data Protection Act 2023**: Compliant data handling
- **Geographic Data Residency**: All data stored within India
- **Audit Trail**: Complete activity logging for compliance
- **Data Minimization**: Only necessary data collection
- **Right to Information**: Transparent data access provisions

## 🚀 Deployment

### Production Deployment

1. **Environment Setup:**
```bash
# Set production environment variables
NODE_ENV=production
DB_SSL=true
# Configure production database and Redis instances
```

2. **Build Application:**
```bash
npm run build
```

3. **Database Migration:**
```bash
npm run db:migrate
```

4. **Start Production Server:**
```bash
npm start
```

### Docker Production Deployment

```bash
# Build production images
docker-compose -f docker-compose.yml -f docker-compose.prod.yml build

# Start production stack
docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

### AWS EC2 Deployment

Detailed deployment scripts and Terraform configurations will be added to the `infrastructure/` directory.

## 👥 User Roles & Permissions

### Role Hierarchy
1. **Admin**: System administration and configuration
2. **Collector**: District-level oversight and final escalation
3. **Dy Collector**: Deputy district-level management
4. **SDO**: Sub-divisional officer oversight
5. **Tahsildar**: Taluka-level feedback management
6. **VLE**: Village Level Entrepreneur (ASSK center operators)
7. **Citizen**: Feedback submission and tracking

### Geographic Access Control
Users are constrained to their assigned geographic boundaries:
- **District Level**: Collector, Dy Collector, SDO
- **Taluka Level**: Tahsildar  
- **Center Level**: VLE
- **Universal**: Admin, Citizen

## 📈 Performance & Scaling

### Current Optimizations
- **Database Indexing**: Comprehensive index strategy
- **Connection Pooling**: PostgreSQL and Redis connection pools
- **Caching Layer**: Redis-based caching for frequent queries
- **Compression**: Gzip compression for API responses
- **CDN Ready**: Static asset optimization

### Scaling Recommendations
- **Horizontal Scaling**: Load balancer with multiple app instances
- **Database Scaling**: Read replicas for analytics queries
- **Caching**: Enhanced Redis cluster for high availability
- **Monitoring**: APM tools for performance monitoring

## 🧪 Testing

### Test Structure (To Be Implemented)
- **Unit Tests**: Individual function testing
- **Integration Tests**: API endpoint testing
- **E2E Tests**: Complete user workflow testing  
- **Load Tests**: Performance and scalability testing
- **Security Tests**: Vulnerability assessment

```bash
# Run tests (when implemented)
npm test
npm run test:integration
npm run test:e2e
npm run test:security
```

## 📚 Documentation

### Available Documentation
- **API Documentation**: Auto-generated Swagger/OpenAPI docs
- **Database Schema**: ER diagrams and table documentation
- **Architecture Docs**: System design and technical specifications
- **User Manual**: End-user documentation (planned)
- **Admin Guide**: System administration guide (planned)

### Documentation Locations
- **Technical Docs**: `/docs/` directory
- **API Docs**: Available at `/api/docs` in development
- **Database Docs**: Database schema comments and ER diagrams

## 🤝 Contributing

### Development Guidelines
1. **Code Standards**: TypeScript with strict mode enabled
2. **Commit Messages**: Conventional commit format
3. **PR Process**: Code review required for all changes
4. **Testing**: Comprehensive test coverage required
5. **Security**: Security review for sensitive changes

### Getting Started with Development
1. Fork the repository
2. Create a feature branch
3. Implement changes with tests
4. Submit pull request with detailed description
5. Address code review feedback

## 🔧 Troubleshooting

### Common Issues

**Database Connection Failed:**
```bash
# Check PostgreSQL status
sudo systemctl status postgresql
# Verify connection string in .env
# Check firewall settings
```

**Redis Connection Failed:**
```bash
# Check Redis status  
sudo systemctl status redis
# Verify Redis configuration
# Check network connectivity
```

**Port Already in Use:**
```bash
# Find process using port 8000
lsof -i :8000
# Kill process or change port in .env
```

### Log Analysis
```bash
# View application logs
tail -f logs/combined-$(date +%Y-%m-%d).log

# View error logs
tail -f logs/error-$(date +%Y-%m-%d).log

# View audit logs
tail -f logs/audit-$(date +%Y-%m-%d).log
```

## 📞 Support

### Technical Support
- **Documentation**: Comprehensive docs in `/docs` directory
- **API Reference**: Available at `/api/docs` endpoint
- **Issue Tracking**: GitHub Issues for bug reports and feature requests
- **Security Issues**: Report privately via email

### Government Contact
- **Project Owner**: Maharashtra Government IT Department
- **Technical Lead**: [To be assigned]
- **Compliance Officer**: [To be assigned]

## 📄 License

This project is developed for the Government of Maharashtra under open source guidelines. See the LICENSE file for details.

## 🙏 Acknowledgments

- **Government of Maharashtra**: Project sponsorship and requirements
- **GIGW 3.0 Guidelines**: Web accessibility and compliance standards
- **Open Source Community**: Libraries and tools that make this project possible
- **Citizens of Maharashtra**: The ultimate beneficiaries of this digital transformation

---

## 🚧 Implementation Status

_Last reviewed: 2026‑06‑25._

### ✅ Working (verified end‑to‑end)
- [x] Backend API (Express + TypeScript) — compiles cleanly, boots, connects to Postgres + Redis
- [x] Auth: JWT login/refresh, bcrypt, RBAC via permissions/groups
- [x] Citizen feedback flow: QR resolve → bilingual questionnaire → submit → feedback ID + email → track
- [x] Auto‑routing of feedback to the Tahsildar by taluka; jurisdiction‑scoped listing
- [x] Database schema + migrations applied; single canonical seed (`backend/src/database/seed.sql`)
- [x] Frontend (Next.js 15, next‑intl en/mr, Shadcn UI) — all role dashboards & pages render

### 🔄 Partial / needs wiring
- [ ] Dashboards still render mock data in many sections (backend data exists — needs wiring)
- [ ] Dynamic questionnaire (admin can add questions, but citizen form/storage still use fixed columns)
- [ ] VLE management (no dedicated `vles` table yet; multi‑center VLE not modelled)
- [ ] Escalation is manual only (no automatic time‑based escalation scheduler)
- [ ] Notifications: email + in‑app implemented; SMS not implemented

### 📋 Planned
- [ ] Automatic escalation (configurable SLA, default 7 days/level) Tahsildar→SDO→Dy Collector→Collector
- [ ] Reports/export, GIGW 3.0 / WCAG 2.1 AA audit, automated tests
- [ ] Production deployment (Nginx, prod compose, infrastructure)

See [RUNBOOK.md](RUNBOOK.md) for local setup and the roadmap in [`docs/12-roadmap.md`](docs/12-roadmap.md).