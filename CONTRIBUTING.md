# Contributing to FACTCHECK.COM

Thank you for considering contributing! This platform fights misinformation, and every contribution matters.

## Getting Started

1. Fork the repository
2. Clone your fork: `git clone https://github.com/YOUR_USERNAME/factcheck.git`
3. Create a feature branch: `git checkout -b feature/your-feature`
4. Copy environment config: `cp .env.example .env`
5. Start infrastructure: `docker compose up postgres redis -d`
6. Install dependencies: `cd backend && npm install && cd ../frontend && npm install`
7. Run migrations: `cd backend && npx prisma migrate dev && npx prisma db seed`
8. Start development: from root, run `npm run dev`

## Development Workflow

- **Backend** runs on `http://localhost:4000` (Swagger docs at `/api/docs`)
- **Frontend** runs on `http://localhost:3000`
- API calls from the frontend proxy through Next.js rewrites to the backend

## Code Standards

- TypeScript strict mode enabled
- Use NestJS decorators and dependency injection patterns
- Validate all inputs with class-validator (backend) or Zod (frontend)
- Sanitize all user input before storage
- Add audit logs for all admin actions

## Pull Request Guidelines

1. Ensure all TypeScript compiles without errors
2. Add/update tests for new features
3. Update the README if you add new API endpoints or features
4. Keep PRs focused — one feature or fix per PR
5. Write clear commit messages

## Reporting Issues

Use GitHub Issues. Include:
- Steps to reproduce
- Expected vs actual behavior
- Environment details (OS, Node version, browser)

## Security

If you discover a security vulnerability, please email security@factcheck.com instead of opening a public issue.
