// Tablas auxiliares que el API crea al arrancar si no existen.
export const ensureBootstrapTables = async (pool) => {
  // Crear tabla de idempotencia para clientes del webview de pagos
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS webview_customers (
        id            INT AUTO_INCREMENT PRIMARY KEY,
        customer_id   VARCHAR(255) NOT NULL,
        username      VARCHAR(255) NOT NULL,
        email         VARCHAR(255) NOT NULL,
        first_name    VARCHAR(255),
        last_name     VARCHAR(255),
        phone         VARCHAR(50),
        created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_username (username),
        UNIQUE KEY uq_email    (email)
      )
    `);
    console.log('>>> [DB] Tabla webview_customers lista.');
  } catch (e) {
    console.warn('>>> [DB] No se pudo crear tabla webview_customers:', e.message);
  }

  // Crear tabla para drafts
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS sales_drafts (
          id VARCHAR(100) PRIMARY KEY,
          tenant_id VARCHAR(100) NOT NULL,
          created_by_user_id INT,
          org_id INT,
          store_id INT,
          client_name VARCHAR(255),
          device_name VARCHAR(255),
          status VARCHAR(100),
          payload LONGTEXT,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
          INDEX idx_tenant (tenant_id)
      );
    `);
    console.log('>>> [DB] Tabla sales_drafts lista.');
  } catch (e) {
    console.warn('>>> [DB] No se pudo crear tabla sales_drafts:', e.message);
  }
};
