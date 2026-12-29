
import { app } from './app.js';

// Get port from environment variables
const PORT = Number(process.env.PORT) || 5000;

// Start the server
app.listen(PORT, '127.0.0.1', () => {
    console.log(`Server is running at http://localhost:${PORT}`);
});
