from sqlalchemy import Column, Integer, String, Boolean, Text
from ..database import Base


class StageSettings(Base):
    __tablename__ = "stage_settings"

    id = Column(Integer, primary_key=True, index=True)
    stage = Column(String(50), unique=True, nullable=False, index=True)
    label = Column(String(200), default="")          # HR-visible display name
    stage_type = Column(String(50), default="field_collection")  # field_collection | typing_test | document_upload
    is_system = Column(Boolean, default=True)         # False = user-created, deletable
    order_index = Column(Integer, default=0)          # position in interview flow
    is_enabled = Column(Boolean, default=True, nullable=False)
    settings_json = Column(Text, default="{}")


class StageFieldConfig(Base):
    __tablename__ = "stage_field_configs"

    id = Column(Integer, primary_key=True, index=True)
    stage = Column(String(50), nullable=False, index=True)
    field_key = Column(String(100), nullable=False)
    label = Column(Text, nullable=False)
    entity_type = Column(String(50), default="text")
    order_index = Column(Integer, default=0)
    is_enabled = Column(Boolean, default=True)
    is_system = Column(Boolean, default=True)
