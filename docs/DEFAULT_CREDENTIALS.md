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
