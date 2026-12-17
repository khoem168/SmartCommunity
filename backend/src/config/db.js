const mysql = require("mysql2/promise");
require("dotenv").config();
const { connectionOptions } = require("./dbOptions");

const pool = mysql.createPool({
  ...connectionOptions(),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 20000,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
});

module.exports = pool;
