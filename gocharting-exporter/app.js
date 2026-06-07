require('dotenv').config();
const express = require('express');
const exportRoutes = require('./routes/export.routes');

const app = express();
app.use(express.json());

app.use('/', exportRoutes);

module.exports = app;
