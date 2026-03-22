from fastapi import FastAPI

app = FastAPI(title="Topological Product Network Analysis API")

@app.get("/")
async def root():
    return {"status": "healthy", "project": "IKTMarket - Topological Product Network Analysis"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
