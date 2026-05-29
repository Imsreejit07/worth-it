import pg8000.dbapi
import sys
import ssl

def main():
    try:
        unverified_context = ssl._create_unverified_context()
        conn = pg8000.dbapi.connect(
            user='postgres.wjlkcyokpqhhcvsjjqyi',
            password='IITDelhi#007',
            host='aws-1-ap-southeast-1.pooler.supabase.com',
            port=6543,
            database='postgres',
            ssl_context=unverified_context
        )
        cursor = conn.cursor()
        
        cursor.execute("SELECT id, email FROM auth.users LIMIT 5;")
        rows = cursor.fetchall()
        print("Users in DB:")
        for r in rows:
            print(f"ID: {r[0]}, Email: {r[1]}")
            
        conn.close()
    except Exception as e:
        print(f"Error: {e}")
        sys.exit(1)

if __name__ == '__main__':
    main()
