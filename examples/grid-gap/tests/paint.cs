using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using System.Windows.Forms;
public static class LocalRender {
  [StructLayout(LayoutKind.Sequential)]
  public struct Rect { public int left, top, right, bottom; }
  [ComImport, Guid("0000010d-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IViewObject {
    [PreserveSig] int Draw(uint aspect, int index, IntPtr unused, IntPtr device,
      IntPtr dcTarget, IntPtr dcDraw, ref Rect bounds, IntPtr window, IntPtr callback, IntPtr state);
  }
  public static void Paint(WebBrowser browser, string path) {
    using(var image = new Bitmap(browser.Width, browser.Height, PixelFormat.Format24bppRgb)) {
      using(var canvas = Graphics.FromImage(image)) {
        canvas.Clear(Color.White);
        var view = (IViewObject)browser.Document.DomDocument;
        var bounds = new Rect { right = browser.Width, bottom = browser.Height };
        IntPtr dc = canvas.GetHdc();
        try {
          int status = view.Draw(1, -1, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, dc,
                                 ref bounds, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero);
          if(status != 0) Marshal.ThrowExceptionForHR(status);
        } finally {canvas.ReleaseHdc(dc);}
      }
      image.Save(path, ImageFormat.Png);
    }
  }
}
