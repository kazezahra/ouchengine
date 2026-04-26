import asyncio
from aiohttp import web
import json
import os

routes = web.RouteTableDef()
connected_websockets = set()

# WebSocket handler
@routes.get('/ws')
async def websocket_handler(request):
    ws = web.WebSocketResponse()
    await ws.prepare(request)
    
    connected_websockets.add(ws)
    print(f"New WS connection. Total: {len(connected_websockets)}")
    
    try:
        async for msg in ws:
            if msg.type == web.WSMsgType.TEXT:
                # Broadcast to all OTHER clients
                for client in connected_websockets:
                    if client != ws and not client.closed:
                        try:
                            await client.send_str(msg.data)
                        except Exception as e:
                            pass
            elif msg.type == web.WSMsgType.ERROR:
                print('ws connection closed with exception %s' % ws.exception())
    finally:
        connected_websockets.remove(ws)
    
    return ws

# Static file serving
# We will explicitly serve index.html for the root route, and handle other static files
@routes.get('/')
async def index_handler(request):
    return web.FileResponse(os.path.join(os.path.dirname(__file__), 'index.html'))

# Serve static directory
routes.static('/', os.path.dirname(__file__))

app = web.Application()
app.add_routes(routes)

if __name__ == '__main__':
    print("🚀 Ouch Engine Unified Server Starting...")
    print("HTTP and WebSockets running on port 3000")
    web.run_app(app, port=3000)
