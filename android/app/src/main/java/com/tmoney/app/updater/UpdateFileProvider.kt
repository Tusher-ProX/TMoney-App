package com.tmoney.app.updater

import androidx.core.content.FileProvider

/** Own subclass so it cannot collide with a library's FileProvider in the merged manifest. */
class UpdateFileProvider : FileProvider()
