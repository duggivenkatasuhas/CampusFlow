import express from 'express';
import cors from 'cors';
import './db.js';

import intelligenceRoutes from './routes/intelligence.js';
import printRoutes from './routes/print.js';
import stationeryRoutes from './routes/stationery.js';
import libraryRoutes from './routes/library.js';
import canteenRoutes from './routes/canteen.js';
import operatorRoutes from './routes/operator.js';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({
    service: 'CampusFlow API',
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

// Suhas (main)
app.use('/api/intelligence', intelligenceRoutes);

// Arun (feat/arun-commerce)
app.use('/api/print', printRoutes);
app.use('/api/stationery', stationeryRoutes);

// Sanal (feat/sanal-ops)
app.use('/api/library', libraryRoutes);
app.use('/api/canteen', canteenRoutes);
app.use('/api/operator', operatorRoutes);

app.listen(PORT, () => {
  console.log(`CampusFlow backend running on http://localhost:${PORT}`);
});
