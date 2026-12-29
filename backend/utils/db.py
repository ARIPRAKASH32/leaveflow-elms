import mysql.connector
from config import Config


def get_db_connection():
    """Create and return a MySQL database connection."""
    try:
        return mysql.connector.connect(
            host=Config.MYSQL_HOST,
            port=Config.MYSQL_PORT,
            user=Config.MYSQL_USER,
            password=Config.MYSQL_PASSWORD,
            database=Config.MYSQL_DATABASE,
            connection_timeout=5,
        )
    except mysql.connector.Error:
        raise
