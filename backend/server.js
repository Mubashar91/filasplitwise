const app=require('./app');;
const dotenv=require('dotenv');

const connectDb = require('./config/db');

dotenv.config();
connectDb();

const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => console.log(`🚀 Server running on http://192.168.11.221:${PORT}`));