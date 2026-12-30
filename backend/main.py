from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from ai_helpers import prompt_agent_service
from routes import user_routes, dataset_routes, profiling_routes, agent_pipeline_routes

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(prompt_agent_service.router)
app.include_router(user_routes.router)
app.include_router(dataset_routes.router)
app.include_router(profiling_routes.router)
app.include_router(agent_pipeline_routes.router)

# uvicorn main:app --reload
