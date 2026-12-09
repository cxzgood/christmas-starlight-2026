【背景音乐 BGM 放置说明】

1. 把你选好的歌曲文件（支持 .mp3 / .m4a / .wav / .ogg / .flac）放进本目录：public/bgm/
   例如：christmas-song.mp3、snowfall.mp3

2. 编辑本目录下的 playlist.json，把歌曲登记进去：
   {
     "tracks": [
       { "title": "Last Christmas", "src": "/bgm/christmas-song.mp3" },
       { "title": "冬日初雪", "src": "/bgm/snowfall.mp3" }
     ]
   }

3. 重新执行 npm run build 后，网页和分享链接里的「🎵 BGM」就会默认播放你选的歌曲，并且整棵圣诞树的灯光和极光会跟着音乐节奏实时律动！
4. 你现在也可以直接在网页的 BGM 面板里点「+ 本地导入歌曲试听」提前试听效果。
