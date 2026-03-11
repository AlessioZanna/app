#!/usr/bin/env python3
"""
Comprehensive backend API testing for Music Notes app
Tests all endpoints with realistic data scenarios
"""

import requests
import json
import sys
from typing import Dict, Any, Optional

# Get backend URL from frontend .env
def get_backend_url():
    try:
        with open('/app/frontend/.env', 'r') as f:
            for line in f:
                if line.startswith('EXPO_PUBLIC_BACKEND_URL='):
                    return line.split('=', 1)[1].strip()
    except FileNotFoundError:
        pass
    return "http://localhost:8001"

BASE_URL = get_backend_url()
API_URL = f"{BASE_URL}/api"

class TestResults:
    def __init__(self):
        self.passed = 0
        self.failed = 0
        self.errors = []
    
    def log_success(self, test_name: str):
        self.passed += 1
        print(f"✅ {test_name}")
    
    def log_failure(self, test_name: str, error: str):
        self.failed += 1
        self.errors.append(f"{test_name}: {error}")
        print(f"❌ {test_name}: {error}")
    
    def summary(self):
        total = self.passed + self.failed
        print(f"\n{'='*50}")
        print(f"TEST SUMMARY: {self.passed}/{total} passed")
        if self.errors:
            print(f"\nFAILURES:")
            for error in self.errors:
                print(f"  - {error}")
        print(f"{'='*50}")
        return self.failed == 0

def make_request(method: str, url: str, data: Optional[Dict] = None) -> tuple:
    """Make HTTP request and return (success, response_data, status_code)"""
    try:
        if method == "GET":
            response = requests.get(url, timeout=10)
        elif method == "POST":
            response = requests.post(url, json=data, timeout=10)
        elif method == "PUT":
            response = requests.put(url, json=data, timeout=10)
        elif method == "DELETE":
            response = requests.delete(url, timeout=10)
        else:
            return False, f"Unsupported method: {method}", 0
        
        try:
            response_data = response.json()
        except:
            response_data = response.text
        
        return response.status_code < 400, response_data, response.status_code
    except requests.exceptions.RequestException as e:
        return False, str(e), 0

def test_health_check(results: TestResults):
    """Test GET /api/ - Health check"""
    success, data, status = make_request("GET", f"{API_URL}/")
    
    if not success:
        results.log_failure("Health Check", f"Request failed: {data}")
        return
    
    if status != 200:
        results.log_failure("Health Check", f"Expected 200, got {status}")
        return
    
    if isinstance(data, dict) and "message" in data:
        results.log_success("Health Check")
    else:
        results.log_failure("Health Check", f"Unexpected response format: {data}")

def test_songs_crud(results: TestResults):
    """Test complete Songs CRUD operations"""
    
    # Test GET /api/songs (initially empty)
    success, data, status = make_request("GET", f"{API_URL}/songs")
    if not success or status != 200:
        results.log_failure("GET Songs (initial)", f"Request failed: {data}")
        return
    
    if not isinstance(data, list):
        results.log_failure("GET Songs (initial)", f"Expected list, got {type(data)}")
        return
    
    results.log_success("GET Songs (initial)")
    
    # Test POST /api/songs - Create song
    song_data = {
        "songName": "My First Track",
        "featuring": "DJ Producer"
    }
    
    success, data, status = make_request("POST", f"{API_URL}/songs", song_data)
    if not success or status != 200:
        results.log_failure("POST Songs (create)", f"Request failed: {data}")
        return
    
    if not isinstance(data, dict) or "id" not in data:
        results.log_failure("POST Songs (create)", f"Expected song object with id, got: {data}")
        return
    
    song_id = data["id"]
    
    # Verify song has default paragraph
    if "paragraphs" not in data or len(data["paragraphs"]) != 1:
        results.log_failure("POST Songs (create)", "Song should have one default paragraph")
        return
    
    if data["paragraphs"][0]["title"] != "Verse 1":
        results.log_failure("POST Songs (create)", f"Default paragraph title should be 'Verse 1', got '{data['paragraphs'][0]['title']}'")
        return
    
    results.log_success("POST Songs (create)")
    
    # Test GET /api/songs/{id} - Get single song
    success, data, status = make_request("GET", f"{API_URL}/songs/{song_id}")
    if not success or status != 200:
        results.log_failure("GET Song by ID", f"Request failed: {data}")
        return
    
    if data["songName"] != "My First Track":
        results.log_failure("GET Song by ID", f"Song name mismatch: expected 'My First Track', got '{data['songName']}'")
        return
    
    results.log_success("GET Song by ID")
    
    # Test PUT /api/songs/{id} - Update song status
    update_data = {
        "status": "yellow",
        "locked": True,
        "favorite": True,
        "beatName": "Heavy Bass Beat"
    }
    
    success, data, status = make_request("PUT", f"{API_URL}/songs/{song_id}", update_data)
    if not success or status != 200:
        results.log_failure("PUT Song (update)", f"Request failed: {data}")
        return
    
    if data["status"] != "yellow" or not data["locked"] or not data["favorite"]:
        results.log_failure("PUT Song (update)", f"Update failed: status={data['status']}, locked={data['locked']}, favorite={data['favorite']}")
        return
    
    results.log_success("PUT Song (update)")
    
    # Test GET /api/songs - Verify updated song in list
    success, data, status = make_request("GET", f"{API_URL}/songs")
    if not success or status != 200:
        results.log_failure("GET Songs (after update)", f"Request failed: {data}")
        return
    
    # Find our song in the list
    our_song = None
    for song in data:
        if song["id"] == song_id:
            our_song = song
            break
    
    if not our_song:
        results.log_failure("GET Songs (after update)", "Our created song not found in song list")
        return
    
    if our_song["status"] != "yellow" or not our_song["locked"] or not our_song["favorite"]:
        results.log_failure("GET Songs (after update)", f"Song updates not reflected in list: status={our_song['status']}, locked={our_song['locked']}, favorite={our_song['favorite']}")
        return
    
    results.log_success("GET Songs (after update)")
    
    return song_id  # Return for paragraph tests

def test_paragraphs_crud(results: TestResults, song_id: str):
    """Test Paragraphs CRUD operations"""
    
    # Test POST /api/songs/{id}/paragraphs - Add paragraph
    paragraph_data = {
        "title": "Chorus",
        "content": "This is my chorus line\nWith some amazing rhyme"
    }
    
    success, data, status = make_request("POST", f"{API_URL}/songs/{song_id}/paragraphs", paragraph_data)
    if not success or status != 200:
        results.log_failure("POST Paragraph (add)", f"Request failed: {data}")
        return
    
    if len(data["paragraphs"]) != 2:
        results.log_failure("POST Paragraph (add)", f"Expected 2 paragraphs, got {len(data['paragraphs'])}")
        return
    
    # Find the new paragraph
    new_paragraph = None
    for p in data["paragraphs"]:
        if p["title"] == "Chorus":
            new_paragraph = p
            break
    
    if not new_paragraph:
        results.log_failure("POST Paragraph (add)", "New paragraph not found")
        return
    
    paragraph_id = new_paragraph["id"]
    results.log_success("POST Paragraph (add)")
    
    # Test PUT /api/songs/{id}/paragraphs/{pid} - Update paragraph
    update_data = {
        "content": "Updated chorus content\nWith better lyrics flow"
    }
    
    success, data, status = make_request("PUT", f"{API_URL}/songs/{song_id}/paragraphs/{paragraph_id}", update_data)
    if not success or status != 200:
        results.log_failure("PUT Paragraph (update)", f"Request failed: {data}")
        return
    
    # Find updated paragraph
    updated_paragraph = None
    for p in data["paragraphs"]:
        if p["id"] == paragraph_id:
            updated_paragraph = p
            break
    
    if not updated_paragraph or updated_paragraph["content"] != update_data["content"]:
        results.log_failure("PUT Paragraph (update)", "Paragraph content not updated correctly")
        return
    
    results.log_success("PUT Paragraph (update)")
    
    # Test DELETE /api/songs/{id}/paragraphs/{pid} - Delete paragraph
    success, data, status = make_request("DELETE", f"{API_URL}/songs/{song_id}/paragraphs/{paragraph_id}")
    if not success or status != 200:
        results.log_failure("DELETE Paragraph", f"Request failed: {data}")
        return
    
    if len(data["paragraphs"]) != 1:
        results.log_failure("DELETE Paragraph", f"Expected 1 paragraph after deletion, got {len(data['paragraphs'])}")
        return
    
    results.log_success("DELETE Paragraph")

def test_pin_management(results: TestResults):
    """Test PIN management operations"""
    
    # Test GET /api/pin - Check if PIN exists (initially should be false)
    success, data, status = make_request("GET", f"{API_URL}/pin")
    if not success or status != 200:
        results.log_failure("GET PIN (check initial)", f"Request failed: {data}")
        return
    
    if not isinstance(data, dict) or "hasPin" not in data:
        results.log_failure("GET PIN (check initial)", f"Expected hasPin field, got: {data}")
        return
    
    results.log_success("GET PIN (check initial)")
    
    # Test POST /api/pin - Set PIN
    pin_data = {"pin": "1234"}
    
    success, data, status = make_request("POST", f"{API_URL}/pin", pin_data)
    if not success or status != 200:
        results.log_failure("POST PIN (set)", f"Request failed: {data}")
        return
    
    if not isinstance(data, dict) or "message" not in data:
        results.log_failure("POST PIN (set)", f"Expected success message, got: {data}")
        return
    
    results.log_success("POST PIN (set)")
    
    # Test GET /api/pin - Verify PIN exists
    success, data, status = make_request("GET", f"{API_URL}/pin")
    if not success or status != 200:
        results.log_failure("GET PIN (after set)", f"Request failed: {data}")
        return
    
    if not data.get("hasPin"):
        results.log_failure("GET PIN (after set)", "PIN should exist after setting")
        return
    
    results.log_success("GET PIN (after set)")
    
    # Test POST /api/pin/verify - Verify correct PIN
    verify_data = {"pin": "1234"}
    
    success, data, status = make_request("POST", f"{API_URL}/pin/verify", verify_data)
    if not success or status != 200:
        results.log_failure("POST PIN Verify (correct)", f"Request failed: {data}")
        return
    
    if not data.get("valid"):
        results.log_failure("POST PIN Verify (correct)", "Correct PIN should be valid")
        return
    
    results.log_success("POST PIN Verify (correct)")
    
    # Test POST /api/pin/verify - Verify incorrect PIN
    verify_data = {"pin": "9999"}
    
    success, data, status = make_request("POST", f"{API_URL}/pin/verify", verify_data)
    if not success or status != 200:
        results.log_failure("POST PIN Verify (incorrect)", f"Request failed: {data}")
        return
    
    if data.get("valid"):
        results.log_failure("POST PIN Verify (incorrect)", "Incorrect PIN should not be valid")
        return
    
    results.log_success("POST PIN Verify (incorrect)")
    
    # Test PUT /api/pin - Change PIN
    change_data = {
        "oldPin": "1234",
        "newPin": "5678"
    }
    
    success, data, status = make_request("PUT", f"{API_URL}/pin", change_data)
    if not success or status != 200:
        results.log_failure("PUT PIN (change)", f"Request failed: {data}")
        return
    
    results.log_success("PUT PIN (change)")
    
    # Test POST /api/pin/verify - Verify new PIN works
    verify_data = {"pin": "5678"}
    
    success, data, status = make_request("POST", f"{API_URL}/pin/verify", verify_data)
    if not success or status != 200:
        results.log_failure("POST PIN Verify (new)", f"Request failed: {data}")
        return
    
    if not data.get("valid"):
        results.log_failure("POST PIN Verify (new)", "New PIN should be valid")
        return
    
    results.log_success("POST PIN Verify (new)")
    
    # Test POST /api/pin/verify - Verify old PIN no longer works
    verify_data = {"pin": "1234"}
    
    success, data, status = make_request("POST", f"{API_URL}/pin/verify", verify_data)
    if not success or status != 200:
        results.log_failure("POST PIN Verify (old after change)", f"Request failed: {data}")
        return
    
    if data.get("valid"):
        results.log_failure("POST PIN Verify (old after change)", "Old PIN should no longer be valid")
        return
    
    results.log_success("POST PIN Verify (old after change)")

def test_error_scenarios(results: TestResults):
    """Test error handling scenarios"""
    
    # Test GET non-existent song
    success, data, status = make_request("GET", f"{API_URL}/songs/non-existent-id")
    if success or status != 404:
        results.log_failure("GET Non-existent Song", f"Expected 404, got {status}")
        return
    
    results.log_success("GET Non-existent Song (404)")
    
    # Test invalid PIN format
    invalid_pin_data = {"pin": "12"}  # Too short
    
    success, data, status = make_request("POST", f"{API_URL}/pin", invalid_pin_data)
    if success or status != 400:
        results.log_failure("POST Invalid PIN", f"Expected 400, got {status}")
        return
    
    results.log_success("POST Invalid PIN (400)")

def cleanup_test_data(results: TestResults, song_id: str):
    """Clean up test data"""
    success, data, status = make_request("DELETE", f"{API_URL}/songs/{song_id}")
    if success and status == 200:
        results.log_success("Cleanup - Delete Test Song")
    else:
        results.log_failure("Cleanup - Delete Test Song", f"Failed to delete: {data}")

def main():
    print(f"Testing Music Notes Backend API at: {API_URL}")
    print("="*50)
    
    results = TestResults()
    
    # Test health check
    test_health_check(results)
    
    # Test songs CRUD
    song_id = test_songs_crud(results)
    
    if song_id:
        # Test paragraphs CRUD
        test_paragraphs_crud(results, song_id)
        
        # Clean up song data
        cleanup_test_data(results, song_id)
    
    # Test PIN management
    test_pin_management(results)
    
    # Test error scenarios
    test_error_scenarios(results)
    
    # Print summary
    success = results.summary()
    
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())