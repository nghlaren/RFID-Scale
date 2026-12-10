// A classic script also runs when HTML is opened directly from Windows Explorer.
if (location.protocol === 'file:') {
  const message = document.getElementById('notice');
  message.className = 'notice error';
  message.setAttribute('role', 'alert');
  message.textContent = 'App chưa được khởi động. Hãy đóng tab này và nhấp đúp START_APP.cmd trong cùng thư mục để mở bằng Chrome. Mở trực tiếp index.html sẽ không dùng được các chức năng. ';
  const link = document.createElement('a');
  link.href = 'http://127.0.0.1:8766/';
  link.textContent = 'Nếu đã chạy START_APP.cmd, mở app tại đây.';
  message.append(link);
}
