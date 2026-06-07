require('dotenv').config();
const app = require('./app');

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`[Server] GoCharting Exporter running on http://localhost:${PORT}`);
});
