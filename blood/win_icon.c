// Applies the SQLCompass icon to BloodUiWindowClass windows on Win32 (titlebar + taskbar + Alt-Tab).
#ifdef _WIN32

#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#ifndef UNICODE
#define UNICODE
#endif
#ifndef _UNICODE
#define _UNICODE
#endif

#include <windows.h>

static HHOOK g_cbt_hook = NULL;
static HICON g_icon_big = NULL;
static HICON g_icon_small = NULL;

static void sqlcompass_apply_icon(HWND hwnd) {
    wchar_t cls[64];
    int n = GetClassNameW(hwnd, cls, 64);
    if (n <= 0 || lstrcmpW(cls, L"BloodUiWindowClass") != 0) {
        return;
    }
    if (g_icon_big != NULL) {
        SendMessageW(hwnd, WM_SETICON, ICON_BIG, (LPARAM)g_icon_big);
        SetClassLongPtrW(hwnd, GCLP_HICON, (LONG_PTR)g_icon_big);
    }
    if (g_icon_small != NULL) {
        SendMessageW(hwnd, WM_SETICON, ICON_SMALL, (LPARAM)g_icon_small);
        SetClassLongPtrW(hwnd, GCLP_HICONSM, (LONG_PTR)g_icon_small);
    }
}

static LRESULT CALLBACK sqlcompass_cbt_proc(int code, WPARAM wParam, LPARAM lParam) {
    if (code == HCBT_CREATEWND || code == HCBT_ACTIVATE) {
        HWND hwnd = (HWND)wParam;
        if (hwnd != NULL) {
            sqlcompass_apply_icon(hwnd);
        }
    }
    return CallNextHookEx(g_cbt_hook, code, wParam, lParam);
}

static HICON sqlcompass_load_icon_size(int cx, int cy) {
    HINSTANCE hinst = GetModuleHandleW(NULL);
    HICON icon = (HICON)LoadImageW(
        hinst,
        MAKEINTRESOURCEW(1),
        IMAGE_ICON,
        cx,
        cy,
        LR_DEFAULTCOLOR
    );
    if (icon != NULL) {
        return icon;
    }
    const wchar_t* paths[2] = {
        L"build\\icon.ico",
        L"..\\build\\icon.ico"
    };
    for (int i = 0; i < 2; i++) {
        icon = (HICON)LoadImageW(
            NULL,
            paths[i],
            IMAGE_ICON,
            cx,
            cy,
            LR_LOADFROMFILE
        );
        if (icon != NULL) {
            return icon;
        }
    }
    return NULL;
}

void sqlcompass_install_win_icon(void) {
    if (g_cbt_hook != NULL) {
        return;
    }
    g_icon_big = sqlcompass_load_icon_size(GetSystemMetrics(SM_CXICON), GetSystemMetrics(SM_CYICON));
    g_icon_small = sqlcompass_load_icon_size(GetSystemMetrics(SM_CXSMICON), GetSystemMetrics(SM_CYSMICON));
    if (g_icon_big == NULL && g_icon_small == NULL) {
        return;
    }
    g_cbt_hook = SetWindowsHookExW(WH_CBT, sqlcompass_cbt_proc, NULL, GetCurrentThreadId());
}

#else

void sqlcompass_install_win_icon(void) {}

#endif
