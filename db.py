import os
from sqlalchemy import create_engine, Column, Integer, String, Text, DateTime, ForeignKey, text
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, relationship
from datetime import datetime

# Get database URL from environment, or check if postgres configurations are set, or default to SQLite
DATABASE_URL = os.environ.get("DATABASE_URL")

if not DATABASE_URL:
    pg_user = os.environ.get("PG_USER", "postgres")
    pg_pass = os.environ.get("PG_PASSWORD") or os.environ.get("POSTGRES_PASSWORD")
    pg_host = os.environ.get("PG_HOST", "localhost")
    pg_port = os.environ.get("PG_PORT", "5432")
    pg_db = os.environ.get("PG_DATABASE", "postgres")
    
    if pg_pass:
        DATABASE_URL = f"postgresql://{pg_user}:{pg_pass}@{pg_host}:{pg_port}/{pg_db}"
    else:
        # SQLite fallback so it works out of the box
        DATABASE_URL = "sqlite:///./hcp_crm.db"

Base = declarative_base()

class HCPInteraction(Base):
    __tablename__ = "hcp_interactions"
    
    id = Column(Integer, primary_key=True, index=True)
    hcp_name = Column(String(255), nullable=False)
    interaction_type = Column(String(100), default="Meeting")
    date = Column(String(100), nullable=True)
    time = Column(String(100), nullable=True)
    attendees = Column(Text, nullable=True)  # Store as JSON string or comma-separated list
    topics_discussed = Column(Text, nullable=True)
    sentiment = Column(String(100), nullable=True)
    product = Column(String(100), nullable=True)
    outcomes = Column(Text, nullable=True)
    follow_up_actions = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    materials = relationship("InteractionMaterial", back_populates="interaction", cascade="all, delete-orphan")
    samples = relationship("InteractionSample", back_populates="interaction", cascade="all, delete-orphan")

class InteractionMaterial(Base):
    __tablename__ = "interaction_materials"
    
    id = Column(Integer, primary_key=True, index=True)
    interaction_id = Column(Integer, ForeignKey("hcp_interactions.id", ondelete="CASCADE"))
    material_name = Column(String(255), nullable=False)
    
    interaction = relationship("HCPInteraction", back_populates="materials")

class InteractionSample(Base):
    __tablename__ = "interaction_samples"
    
    id = Column(Integer, primary_key=True, index=True)
    interaction_id = Column(Integer, ForeignKey("hcp_interactions.id", ondelete="CASCADE"))
    sample_name = Column(String(255), nullable=False)
    
    interaction = relationship("HCPInteraction", back_populates="samples")

# Initialize Engine and Session
try:
    if "sqlite" in DATABASE_URL:
        # SQLite requires different arguments for multi-threading
        engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
    else:
        engine = create_engine(DATABASE_URL)
        
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    # Check connection
    with engine.connect() as conn:
        pass
except Exception as e:
    print(f"Database connection failed for {DATABASE_URL}. Error: {e}")
    print("Falling back to SQLite database...")
    DATABASE_URL = "sqlite:///./hcp_crm.db"
    engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def init_db():
    Base.metadata.create_all(bind=engine)
    try:
        with engine.begin() as conn:
            try:
                conn.execute(text("ALTER TABLE hcp_interactions ADD COLUMN outcomes TEXT"))
            except Exception:
                pass
            try:
                conn.execute(text("ALTER TABLE hcp_interactions ADD COLUMN follow_up_actions TEXT"))
            except Exception:
                pass
    except Exception as e:
        print(f"SQLite migration alert: {e}")

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
