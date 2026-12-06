"""Serve the complete local web distribution, with explicit asset boundaries."""

from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles


def mount_frontend(app: FastAPI, dist: Path) -> None:
    for directory in ("assets", "v47", "vendor"):
        if (dist / directory).is_dir():
            app.mount(
                "/" + directory,
                StaticFiles(directory=dist / directory),
                name=directory,
            )

    @app.get("/{path:path}")
    def frontend(path: str):
        if path.split("/", 1)[0] in {"api", "assets", "v47", "vendor"}:
            raise HTTPException(404, "Rota não encontrada.")
        if not (dist / "index.html").is_file():
            raise HTTPException(503, "Build da aplicação indisponível.")
        return FileResponse(dist / "index.html")
