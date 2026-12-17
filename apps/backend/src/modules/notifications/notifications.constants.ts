import { TimeConstants } from '../../common/constants/time.constants.ts';

export const MailConstants = {
  CONNECTION_TIMEOUT_MS: 5 * TimeConstants.SECOND_MS,
  SOCKET_TIMEOUT_MS: 10 * TimeConstants.SECOND_MS,
} as const;
