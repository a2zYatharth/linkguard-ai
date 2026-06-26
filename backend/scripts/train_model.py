import os
import sys
import random
import string
import lightgbm as lgb
from typing import List

# Add the backend directory to python path so we can import app modules
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app.services.feature_extractor import extract_features, extract_features_vector

def generate_benign_urls(count: int) -> List[str]:
    urls = []
    top_domains = ['google.com', 'youtube.com', 'facebook.com', 'wikipedia.org', 'amazon.com', 'yahoo.com', 'reddit.com', 'netflix.com']
    paths = ['/', '/about', '/contact', '/login', '/products/123', '/user/profile']
    
    for _ in range(count):
        domain = random.choice(top_domains)
        path = random.choice(paths)
        if random.random() < 0.2:
            sub = ''.join(random.choices(string.ascii_lowercase, k=4))
            domain = f"{sub}.{domain}"
        urls.append(f"https://{domain}{path}")
    return urls

def generate_malicious_urls(count: int) -> List[str]:
    urls = []
    tlds = ['xyz', 'top', 'tk', 'vip']
    keywords = ['login', 'secure', 'verify', 'update-account']
    brands = ['paypal', 'apple', 'microsoft']
    
    for _ in range(count):
        choice = random.random()
        if choice < 0.3:
            ip = f"{random.randint(1,255)}.{random.randint(1,255)}.{random.randint(1,255)}.{random.randint(1,255)}"
            urls.append(f"http://{ip}/login.php")
        elif choice < 0.6:
            brand = random.choice(brands)
            tld = random.choice(tlds)
            typo = brand.replace('a', 'e').replace('o', '0').replace('l', '1')
            urls.append(f"https://{typo}.{tld}/")
        else:
            brand = random.choice(brands)
            kw = random.choice(keywords)
            entropy_str = ''.join(random.choices(string.ascii_letters + string.digits, k=40))
            urls.append(f"http://{brand}-{kw}.secure-auth.xyz/{entropy_str}")
            
    return urls

def create_dataset():
    print("Generating synthetic dataset...")
    benign = generate_benign_urls(1000)
    malicious = generate_malicious_urls(1000)
    
    X = []
    y = []
    
    for url in benign:
        feat = extract_features(url)
        vec = extract_features_vector(feat)
        X.append(vec)
        y.append(0) # 0 = Safe
        
    for url in malicious:
        feat = extract_features(url)
        vec = extract_features_vector(feat)
        X.append(vec)
        y.append(1) # 1 = Malicious
        
    return X, y

def train():
    try:
        X, y = create_dataset()
        print(f"Extracted features for {len(X)} URLs (17-dimensional vector).")
        
        import numpy as np
        X = np.array(X, dtype=np.float32)
        y = np.array(y, dtype=np.int32)
        
        train_data = lgb.Dataset(X, label=y)
        
        params = {
            'objective': 'binary',
            'metric': 'binary_logloss',
            'boosting_type': 'gbdt',
            'num_leaves': 31,
            'learning_rate': 0.05,
            'feature_fraction': 0.9,
            'verbose': -1
        }
        
        print("Training LightGBM Booster...")
        bst = lgb.train(params, train_data, num_boost_round=100)
        
        output_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'app', 'models'))
        os.makedirs(output_dir, exist_ok=True)
        model_path = os.path.join(output_dir, 'lightgbm_phishing_model.txt')
        
        bst.save_model(model_path)
        print(f"Success! Model saved to {model_path}")
        
    except Exception as e:
        print(f"Error during training: {e}")

if __name__ == "__main__":
    train()
