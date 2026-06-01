import express from 'express';
import fs from 'fs';
import path from 'path';
import favicon from 'serve-favicon';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import http from 'http';
import https from 'https';
import { Server } from 'socket.io';
import bodyParser from 'body-parser';
import { Request, Response } from 'express';

import config from './config/config';
import { connectDatabase } from './config/db';
import apiRoutes from './routes/api.routes';
import socketService from './services/socket.service';
import errorHandler from './middlewares/errorHandler';

const app = express();

app.use(helmet({
  contentSecurityPolicy: false
}));

app.use(cors());

app.use(morgan('dev'));

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: false }));

app.use(cookieParser());

app.use('/api', apiRoutes);

const angularDistPath = path.join(__dirname, '../../dist/auction-sar');
if (fs.existsSync(angularDistPath)) {
  app.use(express.static(angularDistPath));
  
  if (fs.existsSync(path.join(angularDistPath, 'favicon.ico'))) {
    app.use(favicon(path.join(angularDistPath, 'favicon.ico')));
  }
  
  app.get('*', (req: Request, res: Response) => {
    res.sendFile(path.join(angularDistPath, 'index.html'));
  });
} else {
  app.get('/', (req: Request, res: Response) => {
    res.json({ 
      status: 'API is running', 
      message: 'Angular frontend not built. Access API endpoints directly at /api/*' 
    });
  });
}

app.use(errorHandler);

const httpApp = express();
httpApp.set('port', config.port);

httpApp.get('*', (req: Request, res: Response) => {
  const host = req.headers.host?.split(':')[0];
  res.redirect(`https://${host}:${config.httpsPort}${req.url}`);
});

const httpServer = http.createServer(httpApp);

const httpsOptions = {
  key: fs.readFileSync(config.sslKeyPath),
  cert: fs.readFileSync(config.sslCertPath)
};

const httpsServer = https.createServer(httpsOptions, app);

const io = new Server(httpsServer, {
  cors: {
    origin: [
      `https://localhost:${config.httpsPort}`,
      `http://localhost:${config.httpsPort}`,
      `http://localhost:${config.port}`,
      `http://localhost:4200`,
      `https://localhost:4200`
    ],
    methods: ['GET', 'POST'],
    credentials: true
  },
  pingTimeout: 60000,
  transports: ['websocket', 'polling']
});

socketService.init(io);

const startServer = async () => {
  try {
    await connectDatabase();
    
    httpServer.listen(config.port, () => {
      console.log(`HTTP server for HTTPS redirection running on http://localhost:${config.port}`);
    });
    
    httpsServer.listen(config.httpsPort, () => {
      console.log(`API running on https://localhost:${config.httpsPort}`);
    });
    
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
};

process.on('uncaughtException', (err) => {
    console.error('Uncaught exception. Shutting down...');
  console.error(err.name, err.message);
  process.exit(1);
});

process.on('unhandledRejection', (err) => {
    console.error('Unhandled rejection. Shutting down...');
  console.error(err);
  process.exit(1);
});

startServer();
