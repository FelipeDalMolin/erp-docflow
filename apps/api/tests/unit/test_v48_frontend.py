"""Browser routes and restored workspace assets use the actual release bytes."""

from fastapi import FastAPI
from fastapi.testclient import TestClient

from erp_docflow_api.v48.frontend import mount_frontend


def test_complete_distribution_and_missing_asset_boundaries(tmp_path):
    files = {
        "index.html": "<html>application shell</html>",
        "assets/main.js": "export const application = true;",
        "v47/restored.css": ".v47-surface { color: green; }",
        "vendor/amcharts5-5.22.0/index.js": "window.am5 = {};",
    }
    for name, content in files.items():
        path = tmp_path / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content)
    app = FastAPI()
    mount_frontend(app, tmp_path)
    with TestClient(app) as client:
        for name, content in files.items():
            response = client.get("/" + name)
            assert response.status_code == 200
            assert response.text == content
        assert client.get("/flow").text == files["index.html"]
        assert "text/css" in client.get("/v47/restored.css").headers["content-type"]
        for path in ("/api/missing", "/vendor/missing.js", "/v47/missing.css"):
            assert client.get(path).status_code == 404
        assert client.get("/v47/%2e%2e/index.html").status_code == 404


def test_absent_distribution_does_not_return_html_for_assets(tmp_path):
    app = FastAPI()
    mount_frontend(app, tmp_path)
    with TestClient(app) as client:
        assert client.get("/flow").status_code == 503
        assert client.get("/v47/restored.css").status_code == 404
        assert client.get("/vendor/amcharts5-5.22.0/index.js").status_code == 404
