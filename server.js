import app from './lib/app.js';

const port = Number(process.env.PORT || 4173);
app.listen(port, '0.0.0.0', () => console.log(`Preview running at http://localhost:${port} and on your local network.`));
