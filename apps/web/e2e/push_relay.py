"""Loopback Firefox push service for the disposable E2E server only.

The relay passes the API's encrypted request body through as-is. Firefox creates
the subscription keys, receives the event and decrypts it in its native Push API.
Neither a subscription secret nor a notification payload is written to the log.
"""

from base64 import urlsafe_b64encode
from uuid import UUID, uuid4

import httpx
from fastapi import WebSocket, WebSocketDisconnect


def install(demo):
    create = demo.create_application

    def test_app(settings, **kwargs):
        if settings.environment != 'test' or not settings.database_url.startswith('sqlite'):
            raise RuntimeError('Local Web Push requires an isolated test database')
        settings = settings.model_copy(update={'webpush_allowed_hosts': ('push.test',)})
        app = create(settings, **kwargs)
        channels = {}

        async def forward(request):
            channel = request.url.path.removeprefix('/')
            if request.url.host != 'push.test' or channel not in channels:
                return httpx.Response(410)
            if (
                request.headers.get('content-encoding') != 'aes128gcm'
                or not request.headers.get('authorization', '').startswith('vapid ')
            ):
                return httpx.Response(400)
            await channels[channel].send_json({
                'messageType': 'notification',
                'channelID': channel,
                'version': uuid4().hex,
                'headers': {'encoding': 'aes128gcm'},
                'data': urlsafe_b64encode(request.content).rstrip(b'=').decode('ascii'),
            })
            return httpx.Response(201)

        @app.websocket('/_test/push')
        async def relay(socket: WebSocket):
            if not socket.client or socket.client.host != '127.0.0.1':
                await socket.close()
                return
            app.state.push_dispatcher.transport = httpx.MockTransport(forward)
            accepted = 'push-notification' in socket.scope.get('subprotocols', ())
            await socket.accept(subprotocol='push-notification' if accepted else None)
            try:
                while True:
                    event = await socket.receive_json()
                    kind = event.get('messageType')
                    if kind == 'ack' and any(
                        update.get('code') == 100 for update in event.get('updates', [])
                    ):
                        print('RELAY ack', flush=True)
                    if kind == 'hello':
                        await socket.send_json({
                            'messageType': 'hello', 'status': 200, 'use_webpush': True,
                            'uaid': event.get('uaid') or uuid4().hex,
                        })
                    elif kind in ('register', 'unregister'):
                        channel = str(UUID(event['channelID']))
                        reply = {'messageType': kind, 'channelID': channel, 'status': 200}
                        if kind == 'register':
                            channels[channel] = socket
                            reply['pushEndpoint'] = f'https://push.test/{channel}'
                        else:
                            channels.pop(channel, None)
                        await socket.send_json(reply)
                    elif not event:
                        await socket.send_json({})
            except WebSocketDisconnect:
                pass
            finally:
                for channel, client in list(channels.items()):
                    if client is socket:
                        channels.pop(channel, None)

        return app

    demo.create_application = test_app
