import { describe, expect, mock, test } from 'bun:test';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { ProspectAccessGuard } from 'src/modules/register/guards/prospect-access.guard';
import { ProspectService } from 'src/modules/register/prospect.service';

function setup(cookie?: string) {
  const request = { headers: { cookie }, prospect: undefined as unknown };
  const verifyAccessToken = mock(async () => ({ id: 'prospect-1' }));
  const guard = new ProspectAccessGuard({ verifyAccessToken } as unknown as ProspectService);
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
  } as ExecutionContext;
  return { request, verifyAccessToken, guard, context };
}

describe('ProspectAccessGuard', () => {
  test('[ERROR] returns 403 without access_token cookie', async () => {
    const { guard, context, verifyAccessToken } = setup('other=value');
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
    expect(verifyAccessToken).not.toHaveBeenCalled();
  });

  test('[ERROR] returns 403 for an empty access_token cookie', async () => {
    const { guard, context } = setup('access_token=');
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
  });

  test('[OK] reads access_token among other cookies and attaches prospect', async () => {
    const { guard, context, request, verifyAccessToken } = setup('theme=dark; access_token=jwt-token');
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(verifyAccessToken).toHaveBeenCalledWith('jwt-token');
    expect(request.prospect).toEqual({ id: 'prospect-1' });
  });
});
