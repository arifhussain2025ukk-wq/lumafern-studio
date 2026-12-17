"""Exercise the API without scheduling any paid jobs."""
import secrets
import os
from unittest.mock import patch,AsyncMock,MagicMock
import backend
from fastapi.testclient import TestClient

def test_private():
    password=secrets.token_hex(24)
    with patch.dict(os.environ,STUDIO_PASSWORD=password):
        client=TestClient(backend.api.local())
        auth={"Authorization":"Bearer "+password}
        assert client.get('/health').status_code==401
        assert client.get('/health',headers=auth).json()=={'service':'lumafern'}
        details=dict(prompt='ocean wave',seconds=2,seed=1,w=1024,h=576)
        with patch.object(backend,'render') as render:
            render.spawn.aio=AsyncMock(return_value=MagicMock(object_id="fc-sample"))
            assert client.post('/jobs',data=details).status_code==401
            assert client.post('/jobs',data={**details,'seconds':8},headers=auth).status_code==422
            render.spawn.aio.assert_not_called()
            job=client.post('/jobs',data=details,headers=auth).json()['id']
            assert client.get('/jobs/'+job+'x',headers=auth).status_code==404
            with patch.object(backend.modal.FunctionCall,'from_id') as lookup:
                lookup.return_value.get.aio=AsyncMock(side_effect=TimeoutError)
                assert client.get('/jobs/'+job,headers=auth).status_code==202
                lookup.return_value.get.aio=AsyncMock(return_value=b'fixture')
                response=client.get('/jobs/'+job,headers=auth)
                assert response.headers['content-type']=='video/mp4' and response.content==b'fixture'
if __name__=='__main__':
    test_private()
    print('API checks passed')
