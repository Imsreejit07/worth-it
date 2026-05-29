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
        conn.autocommit = True
        cursor = conn.cursor()
        
        with open('supabase/migrations/20260528999999_admin_platform_overhaul.sql', 'r') as f:
            sql = f.read()
            
        print("Executing migration...")
        cursor.execute(sql)
        print("Migration executed successfully!")
                
        conn.close()
    except Exception as e:
        print(f"Error: {e}")
        sys.exit(1)

if __name__ == '__main__':
    main()
