# Default Credentials

When running the application locally or after seeding the database, the following default accounts are available:

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@example.com` | `password123` |
| **User** | `user@example.com` | `password123` |

### How to Seed the Database

If these accounts do not exist, you can seed the database by running:

```bash
npx prisma db seed
```

This command executes `prisma/seed.ts` which creates these default users.

## API Token for Integrations

Storia now supports API token authentication for protected API routes.

1. Sign in with an admin account.
2. Open `/admin/api-tokens`.
3. Create a token and map it to a specific user.
4. Use it in requests:

```http
Authorization: Bearer <your-token>
```

Notes:
- Tokens can be enabled/disabled or revoked from the admin page.
- Token access follows the mapped user's role/ownership permissions.
