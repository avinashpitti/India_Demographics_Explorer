
import getpass
import pymysql

password = getpass.getpass("Enter your MySQL password: ")

try:
    connection = pymysql.connect(
        host="localhost",
        user="root",
        password=password,
        database="india_demographics",
        port=3306,
    )

    print("Connected to MySQL successfully!")

    with connection.cursor() as cursor:
        cursor.execute("SHOW TABLES")
        tables = cursor.fetchall()
        print("Tables:", tables)

    connection.close()

except pymysql.MySQLError as error:
    print("MySQL connection failed:", error)
