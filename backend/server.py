from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# ================== MODELS ==================

class Paragraph(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str = "Verse"
    content: str = ""
    recordingData: Optional[str] = None  # Base64 encoded audio

class ParagraphCreate(BaseModel):
    title: str = "Verse"
    content: str = ""
    recordingData: Optional[str] = None

class ParagraphUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    recordingData: Optional[str] = None

class Song(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    songName: str
    featuring: str = ""
    imageData: Optional[str] = None  # Base64 encoded image
    status: str = "red"  # red, yellow, green
    locked: bool = False
    paragraphs: List[Paragraph] = []
    beatData: Optional[str] = None  # Base64 encoded beat
    beatName: str = ""
    favorite: bool = False
    createdAt: datetime = Field(default_factory=datetime.utcnow)
    updatedAt: datetime = Field(default_factory=datetime.utcnow)

class SongCreate(BaseModel):
    songName: str
    featuring: str = ""
    imageData: Optional[str] = None

class SongUpdate(BaseModel):
    songName: Optional[str] = None
    featuring: Optional[str] = None
    imageData: Optional[str] = None
    status: Optional[str] = None
    locked: Optional[bool] = None
    beatData: Optional[str] = None
    beatName: Optional[str] = None
    favorite: Optional[bool] = None

class PinData(BaseModel):
    pin: str

class PinVerify(BaseModel):
    oldPin: str
    newPin: str

# ================== ROUTES ==================

@api_router.get("/")
async def root():
    return {"message": "Music Notes API"}

# ----- SONGS -----

@api_router.get("/songs", response_model=List[Song])
async def get_songs():
    songs = await db.songs.find().sort("updatedAt", -1).to_list(1000)
    return [Song(**song) for song in songs]

@api_router.post("/songs", response_model=Song)
async def create_song(input: SongCreate):
    # Create song with one empty paragraph
    song_data = input.dict()
    song_data["id"] = str(uuid.uuid4())
    song_data["paragraphs"] = [Paragraph(title="Verse 1", content="").dict()]
    song_data["status"] = "red"
    song_data["locked"] = False
    song_data["beatData"] = None
    song_data["beatName"] = ""
    song_data["favorite"] = False
    song_data["createdAt"] = datetime.utcnow()
    song_data["updatedAt"] = datetime.utcnow()
    
    await db.songs.insert_one(song_data)
    return Song(**song_data)

@api_router.get("/songs/{song_id}", response_model=Song)
async def get_song(song_id: str):
    song = await db.songs.find_one({"id": song_id})
    if not song:
        raise HTTPException(status_code=404, detail="Song not found")
    return Song(**song)

@api_router.put("/songs/{song_id}", response_model=Song)
async def update_song(song_id: str, input: SongUpdate):
    song = await db.songs.find_one({"id": song_id})
    if not song:
        raise HTTPException(status_code=404, detail="Song not found")
    
    update_data = {k: v for k, v in input.dict().items() if v is not None}
    update_data["updatedAt"] = datetime.utcnow()
    
    await db.songs.update_one({"id": song_id}, {"$set": update_data})
    updated_song = await db.songs.find_one({"id": song_id})
    return Song(**updated_song)

@api_router.delete("/songs/{song_id}")
async def delete_song(song_id: str):
    result = await db.songs.delete_one({"id": song_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Song not found")
    return {"message": "Song deleted"}

# ----- PARAGRAPHS -----

@api_router.post("/songs/{song_id}/paragraphs", response_model=Song)
async def add_paragraph(song_id: str, input: ParagraphCreate):
    song = await db.songs.find_one({"id": song_id})
    if not song:
        raise HTTPException(status_code=404, detail="Song not found")
    
    new_paragraph = Paragraph(**input.dict())
    await db.songs.update_one(
        {"id": song_id},
        {
            "$push": {"paragraphs": new_paragraph.dict()},
            "$set": {"updatedAt": datetime.utcnow()}
        }
    )
    updated_song = await db.songs.find_one({"id": song_id})
    return Song(**updated_song)

@api_router.put("/songs/{song_id}/paragraphs/{paragraph_id}", response_model=Song)
async def update_paragraph(song_id: str, paragraph_id: str, input: ParagraphUpdate):
    song = await db.songs.find_one({"id": song_id})
    if not song:
        raise HTTPException(status_code=404, detail="Song not found")
    
    # Find and update the paragraph
    paragraphs = song.get("paragraphs", [])
    updated = False
    for i, p in enumerate(paragraphs):
        if p["id"] == paragraph_id:
            for key, value in input.dict().items():
                if value is not None:
                    paragraphs[i][key] = value
            updated = True
            break
    
    if not updated:
        raise HTTPException(status_code=404, detail="Paragraph not found")
    
    await db.songs.update_one(
        {"id": song_id},
        {
            "$set": {
                "paragraphs": paragraphs,
                "updatedAt": datetime.utcnow()
            }
        }
    )
    updated_song = await db.songs.find_one({"id": song_id})
    return Song(**updated_song)

@api_router.delete("/songs/{song_id}/paragraphs/{paragraph_id}", response_model=Song)
async def delete_paragraph(song_id: str, paragraph_id: str):
    song = await db.songs.find_one({"id": song_id})
    if not song:
        raise HTTPException(status_code=404, detail="Song not found")
    
    paragraphs = song.get("paragraphs", [])
    original_length = len(paragraphs)
    paragraphs = [p for p in paragraphs if p["id"] != paragraph_id]
    
    if len(paragraphs) == original_length:
        raise HTTPException(status_code=404, detail="Paragraph not found")
    
    await db.songs.update_one(
        {"id": song_id},
        {
            "$set": {
                "paragraphs": paragraphs,
                "updatedAt": datetime.utcnow()
            }
        }
    )
    updated_song = await db.songs.find_one({"id": song_id})
    return Song(**updated_song)

# ----- PIN -----

@api_router.get("/pin")
async def get_pin():
    pin_doc = await db.settings.find_one({"type": "pin"})
    if pin_doc:
        return {"hasPin": True}
    return {"hasPin": False}

@api_router.post("/pin")
async def set_pin(input: PinData):
    if len(input.pin) != 4 or not input.pin.isdigit():
        raise HTTPException(status_code=400, detail="PIN must be 4 digits")
    
    await db.settings.update_one(
        {"type": "pin"},
        {"$set": {"type": "pin", "pin": input.pin}},
        upsert=True
    )
    return {"message": "PIN set successfully"}

@api_router.post("/pin/verify")
async def verify_pin(input: PinData):
    pin_doc = await db.settings.find_one({"type": "pin"})
    if not pin_doc:
        raise HTTPException(status_code=404, detail="No PIN set")
    
    if pin_doc["pin"] == input.pin:
        return {"valid": True}
    return {"valid": False}

@api_router.put("/pin")
async def change_pin(input: PinVerify):
    pin_doc = await db.settings.find_one({"type": "pin"})
    if not pin_doc:
        raise HTTPException(status_code=404, detail="No PIN set")
    
    if pin_doc["pin"] != input.oldPin:
        raise HTTPException(status_code=400, detail="Invalid old PIN")
    
    if len(input.newPin) != 4 or not input.newPin.isdigit():
        raise HTTPException(status_code=400, detail="New PIN must be 4 digits")
    
    await db.settings.update_one(
        {"type": "pin"},
        {"$set": {"pin": input.newPin}}
    )
    return {"message": "PIN changed successfully"}

# Reset PIN (senza richiedere il vecchio PIN)
class PinReset(BaseModel):
    newPin: str
    confirmPin: str

@api_router.post("/pin/reset")
async def reset_pin(input: PinReset):
    if len(input.newPin) != 4 or not input.newPin.isdigit():
        raise HTTPException(status_code=400, detail="New PIN must be 4 digits")
    
    if input.newPin != input.confirmPin:
        raise HTTPException(status_code=400, detail="PINs do not match")
    
    await db.settings.update_one(
        {"type": "pin"},
        {"$set": {"type": "pin", "pin": input.newPin}},
        upsert=True
    )
    return {"message": "PIN reset successfully"}

# Duplica paragrafo
@api_router.post("/songs/{song_id}/paragraphs/{paragraph_id}/duplicate", response_model=Song)
async def duplicate_paragraph(song_id: str, paragraph_id: str):
    song = await db.songs.find_one({"id": song_id})
    if not song:
        raise HTTPException(status_code=404, detail="Song not found")
    
    paragraphs = song.get("paragraphs", [])
    source_paragraph = None
    for p in paragraphs:
        if p["id"] == paragraph_id:
            source_paragraph = p
            break
    
    if not source_paragraph:
        raise HTTPException(status_code=404, detail="Paragraph not found")
    
    # Crea copia con nuovo ID
    new_paragraph = Paragraph(
        title=source_paragraph["title"],
        content=source_paragraph["content"],
        recordingData=None  # Non copiare la registrazione
    )
    
    await db.songs.update_one(
        {"id": song_id},
        {
            "$push": {"paragraphs": new_paragraph.dict()},
            "$set": {"updatedAt": datetime.utcnow()}
        }
    )
    updated_song = await db.songs.find_one({"id": song_id})
    return Song(**updated_song)

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
