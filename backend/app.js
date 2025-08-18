const express = require('express');
const cors = require('cors');
require('./models/User');
require('./models/Group');
require('./models/Friend');
require('./models/Expense');
require('./models/Activity');
require('./models/Loan');
const userRoutes = require('./routes/userRoutes');
const groupRoutes = require('./routes/groupRoutes');
const friendRoutes = require('./routes/friendRoutes');
const expenseRoutes = require('./routes/expenseRoutes');
const activityRoutes = require('./routes/activityRoutes');
const loanRoutes = require('./routes/loanRoutes');


const app = express();

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/users', userRoutes); // now handles /register, /login, /logout
app.use('/api/groups', groupRoutes);
app.use('/api/friends', friendRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/loans', loanRoutes);

module.exports = app;
