import { MongoDBContainer } from '@testcontainers/mongodb';

// Playwright owns this process. Set the disposable URI before loading the real API.
const container = await new MongoDBContainer('mongo:8.0.40').start();
process.env.MONGODB_URI = `${container.getConnectionString()}/browser_test?replicaSet=rs0&directConnection=true`;
await import('../src/server.ts');
