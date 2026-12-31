; The Windows installer (Inno Setup 6), built by release/build.mjs. For the current user; no administrator rights.
; Silent use: SC-Ship-Page-Setup.exe /VERYSILENT /DIR="folder" /GAMEDIR="folder that holds LIVE"
[Setup]
AppId={{6E3A0B57-54B7-4D0A-9C55-2C1D8E0B7A41}
AppName=SC Ship Page
AppVersion={#Version}
AppPublisher=turbomursu
AppPublisherURL=https://github.com/turbomursu/SC-ship-page
DefaultDirName={localappdata}\Programs\SC Ship Page
DisableDirPage=no
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
OutputDir=..\dist
OutputBaseFilename=SC-Ship-Page-Setup-{#Version}
SetupIconFile=icon.ico
UninstallDisplayIcon={app}\icon.ico
WizardStyle=modern
Compression=lzma2
CloseApplications=no

[Tasks]
Name: desktopicon; Description: "Create a &desktop shortcut"

[Files]
; First, because the wizard uses them to look for the game.
Source: "..\dist\windows\node.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\dist\windows\gamefolder.mjs"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\dist\windows\*"; Excludes: "node.exe,gamefolder.mjs"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs

[Icons]
Name: "{autoprograms}\SC Ship Page"; Filename: "{app}\Start Ship Page.cmd"; WorkingDir: "{app}"; IconFilename: "{app}\icon.ico"
Name: "{autodesktop}\SC Ship Page"; Filename: "{app}\Start Ship Page.cmd"; WorkingDir: "{app}"; IconFilename: "{app}\icon.ico"; Tasks: desktopicon

[Run]
Filename: "{app}\Start Ship Page.cmd"; Description: "Open the ship page now"; Flags: postinstall nowait skipifsilent shellexec

[UninstallDelete]
Type: files; Name: "{app}\data\settings.json"
Type: files; Name: "{app}\data\schema.json"
Type: dirifempty; Name: "{app}\data"
Type: dirifempty; Name: "{app}"

[Code]
var
  GamePage: TInputDirWizardPage;
  Searched: Boolean;

{ Runs gamefolder.mjs with the Node.js inside this installer and gives its answer, or nothing. }
function AskFinder(Args: String): String;
var
  Code: Integer;
  Answer: AnsiString;
begin
  Result := '';
  if not FileExists(ExpandConstant('{tmp}\node.exe')) then begin
    ExtractTemporaryFile('node.exe');
    ExtractTemporaryFile('gamefolder.mjs');
  end;
  DeleteFile(ExpandConstant('{tmp}\game.txt'));
  if Exec(ExpandConstant('{tmp}\node.exe'), ExpandConstant('"{tmp}\gamefolder.mjs" ' + Args + ' --out "{tmp}\game.txt"'), '', SW_HIDE, ewWaitUntilTerminated, Code) then
    if LoadStringFromFile(ExpandConstant('{tmp}\game.txt'), Answer) then
      Result := UTF8Decode(Answer);
end;

function CheckFolder(Dir: String): String;
begin
  { A quote or a closing backslash would break the command line. }
  StringChangeEx(Dir, '"', '', True);
  Dir := RemoveBackslashUnlessRoot(Trim(Dir));
  if (Length(Dir) = 3) and (Dir[3] = '\') then Dir := Copy(Dir, 1, 2);
  StringChangeEx(Dir, '{', '{{', True);
  Result := AskFinder('--check "' + Dir + '"');
end;

procedure SearchGame;
var
  Found, Given: String;
begin
  if Searched then Exit;
  Searched := True;
  Given := ExpandConstant('{param:GAMEDIR|}');
  if Given <> '' then
    Found := CheckFolder(Given)
  else begin
    Found := GetPreviousData('GameDir', '');
    if Found <> '' then Found := CheckFolder(Found);
    if Found = '' then Found := AskFinder('--detect');
  end;
  if Found <> '' then begin
    GamePage.SubCaptionLabel.Caption := 'Star Citizen was found here. If this is right, click Next. Otherwise choose the folder that holds LIVE.';
    GamePage.Values[0] := Found;
  end else begin
    GamePage.SubCaptionLabel.Caption := 'Star Citizen was not found automatically. Choose its folder: the one that holds LIVE, usually named StarCitizen.';
    if Given <> '' then GamePage.Values[0] := Given
    else GamePage.Values[0] := ExpandConstant('{sd}\Program Files\Roberts Space Industries\StarCitizen');
  end;
end;

procedure InitializeWizard;
begin
  GamePage := CreateInputDirPage(wpSelectDir, 'Star Citizen folder', 'Where is Star Citizen installed?', 'Looking for Star Citizen...', False, '');
  GamePage.Add('');
end;

procedure CurPageChanged(CurPageID: Integer);
begin
  if CurPageID = GamePage.ID then SearchGame;
end;

function NextButtonClick(CurPageID: Integer): Boolean;
var
  Found: String;
begin
  Result := True;
  if (CurPageID <> GamePage.ID) or WizardSilent then Exit;
  Found := CheckFolder(GamePage.Values[0]);
  if Found <> '' then
    GamePage.Values[0] := Found
  else
    Result := MsgBox('Star Citizen was not found in this folder.' + #13#10#13#10 + 'Choose the folder that holds LIVE. Install anyway? You can run this installer again later to change the folder.', mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES;
end;

procedure RegisterPreviousData(PreviousDataKey: Integer);
begin
  SearchGame;
  SetPreviousData(PreviousDataKey, 'GameDir', GamePage.Values[0]);
end;

function UpdateReadyMemo(Space, NewLine, MemoUserInfoInfo, MemoDirInfo, MemoTypeInfo, MemoComponentsInfo, MemoGroupInfo, MemoTasksInfo: String): String;
begin
  Result := MemoDirInfo + NewLine + NewLine + 'Star Citizen folder:' + NewLine + Space + GamePage.Values[0];
  if MemoTasksInfo <> '' then Result := Result + NewLine + NewLine + MemoTasksInfo;
end;

{ A running ship page keeps node.exe in use, so stop it: only the one in this folder. }
procedure StopPage(Dir: String);
var
  Code: Integer;
begin
  StringChangeEx(Dir, '''', '''''', True);
  Exec(ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe'), '-NoProfile -Command "Get-Process node -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq ''' + Dir + '\node.exe'' } | Stop-Process -Force; Start-Sleep -Milliseconds 300"', '', SW_HIDE, ewWaitUntilTerminated, Code);
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  Result := '';
  if FileExists(ExpandConstant('{app}\node.exe')) then StopPage(ExpandConstant('{app}'));
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  Code: Integer;
  Dir: String;
begin
  if CurStep <> ssPostInstall then Exit;
  SearchGame;
  Dir := GamePage.Values[0];
  StringChangeEx(Dir, '"', '', True);
  Dir := RemoveBackslash(Dir);
  Exec(ExpandConstant('{app}\node.exe'), '"' + ExpandConstant('{app}') + '\gamefolder.mjs" --save "' + Dir + '"', '', SW_HIDE, ewWaitUntilTerminated, Code);
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if CurUninstallStep = usUninstall then StopPage(ExpandConstant('{app}'));
end;
