import unittest
from unittest.mock import Mock

from android_preview import ARTIFACT, BRANCH, REPO, preview

RUN = dict(id=1, head_branch=BRANCH, conclusion="success", event="push",
           head_repository={"full_name": REPO})
APK = dict(name=ARTIFACT, expired=False)


class PreviewTest(unittest.TestCase):
    def test_skip_missing_and_expired(self):
        older = dict(RUN, id=2)
        get = Mock(side_effect=[
            {"workflow_runs": [RUN, older]},
            {"artifacts": [dict(APK, name="internal"), dict(APK, expired=True)]},
            {"artifacts": [APK]},
        ])
        self.assertEqual(preview(get), (older, APK))
        get.assert_called_with("runs/2/artifacts?per_page=100")

    def test_ignore_unrelated_runs(self):
        runs = [dict(RUN, **change) for change in (
            dict(head_branch="main"), dict(conclusion="failure"),
            dict(event="pull_request"), dict(head_repository={"full_name": "other/repo"}),
        )]
        get = Mock(return_value={"workflow_runs": runs})
        self.assertIsNone(preview(get))
        self.assertEqual(get.call_count, 1)


if __name__ == "__main__":
    unittest.main()
