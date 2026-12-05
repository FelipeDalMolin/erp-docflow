"""Bound actual request bytes, including chunked multipart uploads."""

from starlette.responses import JSONResponse


class BodyLimitMiddleware:
    def __init__(self, app, limit=22 * 1024 * 1024):
        self.app = app
        self.limit = limit

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] in ("GET", "HEAD"):
            return await self.app(scope, receive, send)
        headers = dict(scope.get("headers", []))
        try:
            length = int(headers.get(b"content-length", b"0"))
            if length < 0:
                raise ValueError
        except ValueError:
            return await JSONResponse(
                {"detail": "Tamanho de requisição inválido."}, 400
            )(scope, receive, send)
        chunks = []
        size = 0
        while length <= self.limit:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            size += len(chunk)
            if size > self.limit:
                break
            chunks.append(chunk)
            if not message.get("more_body", False):
                body = b"".join(chunks)
                delivered = False

                async def replay():
                    nonlocal delivered
                    if not delivered:
                        delivered = True
                        return {
                            "type": "http.request",
                            "body": body,
                            "more_body": False,
                        }
                    return await receive()

                return await self.app(scope, replay, send)
        await JSONResponse({"detail": "Arquivo excede o limite de 20 MiB."}, 413)(
            scope, receive, send
        )
