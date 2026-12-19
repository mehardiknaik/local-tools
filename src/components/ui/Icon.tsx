import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BankIcon,
  CalculatorIcon,
  CoinsIcon,
  ChartLineUpIcon,
  CaretRightIcon,
  ChatTextIcon,
  ChatsCircleIcon,
  CircleHalfIcon,
  ClockCounterClockwiseIcon,
  CheckIcon,
  CopyIcon,
  DesktopIcon,
  DeviceMobileIcon,
  DeviceTabletIcon,
  DownloadSimpleIcon,
  FileIcon,
  HouseIcon,
  LinkSimpleIcon,
  ListIcon,
  MoonIcon,
  SunIcon,
  TargetIcon,
  TrendUpIcon,
  LockIcon,
  MicrophoneIcon,
  MicrophoneSlashIcon,
  MonitorArrowUpIcon,
  PaperPlaneTiltIcon,
  PercentIcon,
  PiggyBankIcon,
  PencilSimpleIcon,
  PhoneDisconnectIcon,
  PhoneIcon,
  PlusIcon,
  ShareNetworkIcon,
  ShieldCheckIcon,
  SidebarSimpleIcon,
  SquaresFourIcon,
  TrashIcon,
  UploadSimpleIcon,
  VideoCameraIcon,
  VideoCameraSlashIcon,
  WarningCircleIcon,
  WhatsappLogoIcon,
  XIcon,
  type IconProps as PhosphorProps,
  type IconWeight
} from '@phosphor-icons/react';
import type { ComponentType } from 'react';

/**
 * Icons by name, from Phosphor (https://phosphoricons.com).
 * Names keep data files (src/data/data.ts) plain strings. Add an icon here to use it.
 */
const ICONS = {
  grid: SquaresFourIcon,
  home: HouseIcon,
  menu: ListIcon,
  share: ShareNetworkIcon,
  send: PaperPlaneTiltIcon,
  video: VideoCameraIcon,
  videoOff: VideoCameraSlashIcon,
  mic: MicrophoneIcon,
  micOff: MicrophoneSlashIcon,
  screen: MonitorArrowUpIcon,
  phone: PhoneIcon,
  phoneOff: PhoneDisconnectIcon,
  file: FileIcon,
  upload: UploadSimpleIcon,
  download: DownloadSimpleIcon,
  text: ChatTextIcon,
  chat: ChatsCircleIcon,
  copy: CopyIcon,
  check: CheckIcon,
  close: XIcon,
  link: LinkSimpleIcon,
  warning: WarningCircleIcon,
  shield: ShieldCheckIcon,
  desktop: DesktopIcon,
  mobile: DeviceMobileIcon,
  tablet: DeviceTabletIcon,
  pencil: PencilSimpleIcon,
  arrowLeft: ArrowLeftIcon,
  arrowRight: ArrowRightIcon,
  caretRight: CaretRightIcon,
  plus: PlusIcon,
  trash: TrashIcon,
  lock: LockIcon,
  sun: SunIcon,
  moon: MoonIcon,
  auto: CircleHalfIcon,
  sidebar: SidebarSimpleIcon,
  calculator: CalculatorIcon,
  chartUp: ChartLineUpIcon,
  percent: PercentIcon,
  bank: BankIcon,
  coins: CoinsIcon,
  trendUp: TrendUpIcon,
  piggyBank: PiggyBankIcon,
  target: TargetIcon,
  whatsapp: WhatsappLogoIcon,
  history: ClockCounterClockwiseIcon
} satisfies Record<string, ComponentType<PhosphorProps>>;

export type IconName = keyof typeof ICONS;

export interface IconProps extends Omit<PhosphorProps, 'ref'> {
  name: IconName;
  size?: number;
  weight?: IconWeight;
}

/** Decorative icon: hidden from screen readers, so label the control around it. */
const Icon = ({ name, size = 20, weight = 'regular', ...rest }: IconProps) => {
  const Component = ICONS[name];
  return <Component size={size} weight={weight} aria-hidden="true" focusable="false" {...rest} />;
};

export default Icon;
