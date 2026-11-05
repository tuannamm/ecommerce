import compression from 'compression';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';

import initMongoDB from './dbs/init.mongodb';
import router from './routes';
import { ErrorResponse } from './core/error.response';

const app = express();

// init middleware
app.use(morgan('dev'));
app.use(helmet());
app.use(compression());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// init db
initMongoDB;
// checkOverload();

// init route
app.use('', router);

// handling error
app.use((req, res, next) => {
  next(new ErrorResponse('Not found', 404));
});

app.use((error:any, req:any, res: any, next:any) => {
  const statusCode = error.status || 500
  return res.status(statusCode).json({
    status: 'error',
    code: statusCode,
    message: error.message || "Internal server error"
  })
})

export default app;
