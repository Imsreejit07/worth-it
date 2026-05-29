import re
import time
import sys
import os
import urllib.parse

log_path = r"C:\Users\sreej\.gemini\antigravity\brain\74cb0fca-91e5-448d-885a-d21c6d8b33bc\.system_generated\tasks\task-6357.log"
output_md = r"C:\Users\sreej\.gemini\antigravity\brain\74cb0fca-91e5-448d-885a-d21c6d8b33bc\expo_qr.md"

print("Waiting for Expo URL...")
url = None
for i in range(20):
    if os.path.exists(log_path):
        with open(log_path, 'r', encoding='utf-8') as f:
            content = f.read()
            match = re.search(r'(exp://[a-zA-Z0-9.-]+:[0-9]+)', content)
            if match:
                url = match.group(1)
                break
    time.sleep(1)

if url:
    print(f"Found URL: {url}")
    encoded_url = urllib.parse.quote(url)
    qr_url = f"https://api.qrserver.com/v1/create-qr-code/?size=250x250&data={encoded_url}"
    
    with open(output_md, 'w') as f:
        f.write(f"# Scan this QR Code with Expo Go\n\n![Expo QR]({qr_url})\n\nURL: {url}")
    print("QR Code markdown generated successfully.")
else:
    print("Failed to find Expo URL in logs.")
    sys.exit(1)
