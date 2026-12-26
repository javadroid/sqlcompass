// Applies the SQLCompass icon and right-click forwarding to BloodUiWindowClass on Win32.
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
#include <stdint.h>

static HHOOK g_cbt_hook = NULL;
static HICON g_icon_big = NULL;
static HICON g_icon_small = NULL;
static WNDPROC g_orig_wndproc = NULL;
static HWND g_subclassed_hwnd = NULL;

static volatile LONG g_rclick_pending = 0;
static float g_rclick_x = 0.0f;
static float g_rclick_y = 0.0f;

static LRESULT CALLBACK sqlcompass_wndproc(HWND hwnd, UINT msg, WPARAM wParam, LPARAM lParam) {
    if (msg == WM_RBUTTONDOWN) {
        return 0;
    }
    if (msg == WM_RBUTTONUP) {
        int px = (int)(short)LOWORD(lParam);
        int py = (int)(short)HIWORD(lParam);
        UINT dpi = GetDpiForWindow(hwnd);
        float scale = dpi > 0u ? (96.0f / (float)dpi) : 1.0f;
        g_rclick_x = (float)px * scale;
        g_rclick_y = (float)py * scale;
        InterlockedExchange(&g_rclick_pending, 1);
        PostMessageW(hwnd, WM_KEYDOWN, VK_F12, 0);
        return 0;
    }
    if (msg == WM_NCDESTROY && g_orig_wndproc != NULL && hwnd == g_subclassed_hwnd) {
        WNDPROC orig = g_orig_wndproc;
        SetWindowLongPtrW(hwnd, GWLP_WNDPROC, (LONG_PTR)orig);
        g_orig_wndproc = NULL;
        g_subclassed_hwnd = NULL;
        return CallWindowProcW(orig, hwnd, msg, wParam, lParam);
    }
    if (g_orig_wndproc != NULL) {
        return CallWindowProcW(g_orig_wndproc, hwnd, msg, wParam, lParam);
    }
    return DefWindowProcW(hwnd, msg, wParam, lParam);
}

static void sqlcompass_apply_window_hooks(HWND hwnd) {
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
    if (g_orig_wndproc == NULL && g_subclassed_hwnd == NULL) {
        WNDPROC prev = (WNDPROC)SetWindowLongPtrW(hwnd, GWLP_WNDPROC, (LONG_PTR)sqlcompass_wndproc);
        if (prev != NULL && prev != sqlcompass_wndproc) {
            g_orig_wndproc = prev;
            g_subclassed_hwnd = hwnd;
        }
    }
}

static LRESULT CALLBACK sqlcompass_cbt_proc(int code, WPARAM wParam, LPARAM lParam) {
    if (code == HCBT_CREATEWND || code == HCBT_ACTIVATE) {
        HWND hwnd = (HWND)wParam;
        if (hwnd != NULL) {
            sqlcompass_apply_window_hooks(hwnd);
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
    g_cbt_hook = SetWindowsHookExW(WH_CBT, sqlcompass_cbt_proc, NULL, GetCurrentThreadId());
}

int32_t sqlcompass_take_right_click(void) {
    return InterlockedExchange(&g_rclick_pending, 0) != 0 ? 1 : 0;
}

float sqlcompass_right_click_x(void) {
    return g_rclick_x;
}

float sqlcompass_right_click_y(void) {
    return g_rclick_y;
}

#else

#include <stdint.h>

void sqlcompass_install_win_icon(void) {}
int32_t sqlcompass_take_right_click(void) { return 0; }
float sqlcompass_right_click_x(void) { return 0.0f; }
float sqlcompass_right_click_y(void) { return 0.0f; }

#endif
